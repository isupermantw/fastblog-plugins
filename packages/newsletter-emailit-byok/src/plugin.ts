import {
	pluginResponse,
	pluginRoute,
	type PluginContext,
	type SandboxedPlugin,
	type SandboxedRouteContext,
} from "emdash/plugin";
import {
	blocks,
	elements,
	type Block,
	type BlockInteraction,
	type BlockResponse,
	type TableColumn,
} from "@emdash-cms/blocks/server";
import { z } from "zod";
import {
	buildGuideKitBlocks,
	buildLocaleSwitcherMenu,
	formatUiTemplate,
	getDefaultGuideKitLabels,
	handleGuideKitAction,
	loadGuideKitState,
	resolveSandboxUiLocale,
} from "../../../shared/block-guide-kit.js";
import { NEWSLETTER_LITE_MESSAGES, type NewsletterLiteMsgKey } from "./i18n-messages.js";

const KV_SUB_PREFIX = "sub:";
const KV_COOLDOWN_PREFIX = "cooldown:";
const KV_HMAC_KEY = "hmac_secret";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function stripDangerousEmailHtml(raw: string): string {
	return String(raw || "")
		.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
		.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
		.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

export interface SubscriberRecord {
	email: string;
	name: string;
	status: "active" | "pending" | "unsubscribed";
	createdAt: string;
	updatedAt: string;
}

function normalizeEmail(raw: unknown): string {
	return String(raw || "").trim().toLowerCase();
}

function escapeHtml(raw: string): string {
	return raw
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

async function ensureHmacSecret(ctx: PluginContext): Promise<string> {
	const existing = await ctx.kv.get<string>(KV_HMAC_KEY);
	if (typeof existing === "string" && existing.length >= 16) return existing;
	const bytes = new Uint8Array(24);
	crypto.getRandomValues(bytes);
	const secret = `nl_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
	await ctx.kv.set(KV_HMAC_KEY, secret);
	return secret;
}

async function signToken(secret: string, purpose: string, email: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${purpose}:${email}`));
	return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyToken(secret: string, purpose: string, email: string, token: string): Promise<boolean> {
	if (!token || token.length < 16) return false;
	const expected = await signToken(secret, purpose, email);
	if (expected.length !== token.length) return false;
	let diff = 0;
	for (let i = 0; i < expected.length; i++) {
		diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
	}
	return diff === 0;
}

async function loadSettings(ctx: PluginContext) {
	const [apiKey, fromEmail, fromName, doubleOptIn, siteOrigin] = await Promise.all([
		ctx.settings.get<string>("emailitApiKey").catch(() => ""),
		ctx.settings.get<string>("fromEmail").catch(() => ""),
		ctx.settings.get<string>("fromName").catch(() => "Newsletter"),
		ctx.settings.get<boolean>("doubleOptIn").catch(() => true),
		ctx.settings.get<string>("siteOrigin").catch(() => ""),
	]);
	return {
		apiKey: String(apiKey || "").trim(),
		fromEmail: String(fromEmail || "").trim(),
		fromName: String(fromName || "Newsletter").trim() || "Newsletter",
		doubleOptIn: doubleOptIn !== false,
		siteOrigin: String(siteOrigin || "").trim().replace(/\/+$/, ""),
	};
}

async function listSubscribers(ctx: PluginContext): Promise<SubscriberRecord[]> {
	const entries = await ctx.kv.list(KV_SUB_PREFIX);
	const out: SubscriberRecord[] = [];
	for (const e of entries) {
		const v = e.value as SubscriberRecord | null;
		if (v && typeof v.email === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function sendEmailit(
	ctx: PluginContext,
	apiKey: string,
	from: string,
	to: string,
	subject: string,
	html: string,
	unsubscribeUrl?: string,
): Promise<{ ok: boolean; error?: string }> {
	const headers: Record<string, string> = {};
	if (unsubscribeUrl) {
		headers["List-Unsubscribe"] = `<${unsubscribeUrl}>`;
		headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
	}
	const res = await ctx.http.fetch("https://api.emailit.com/v2/emails", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiKey}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			from: from.replace(/[\r\n]+/g, " ").trim(),
			to: [to],
			subject: subject.replace(/[\r\n]+/g, " ").trim(),
			html,
			...(Object.keys(headers).length ? { headers } : {}),
		}),
	});
	if (!res.ok) {
		return { ok: false, error: `HTTP ${res.status}` };
	}
	return { ok: true };
}

function buildEmbedCode(origin: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-newsletter="default"></div>\n<script src="${base}/_emdash/api/plugins/newsletter-emailit-byok/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	const endpoint = `${origin}/_emdash/api/plugins/newsletter-emailit-byok/subscribe`;
	return `(function(){var els=document.querySelectorAll('[data-emdash-newsletter]');els.forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';el.textContent='';var f=document.createElement('form');f.style.cssText='display:flex;flex-wrap:wrap;gap:8px;max-width:460px;font-family:system-ui,sans-serif';var inp=document.createElement('input');inp.type='email';inp.name='email';inp.required=true;inp.placeholder='you@example.com';inp.style.cssText='flex:1;min-width:200px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px';var btn=document.createElement('button');btn.type='submit';btn.style.cssText='padding:10px 18px;border:none;border-radius:8px;background:#0f172a;color:#fff;font-weight:600;cursor:pointer';btn.textContent='Subscribe';var m=document.createElement('div');m.style.cssText='width:100%;font-size:13px;color:#334155';f.appendChild(inp);f.appendChild(btn);f.appendChild(m);el.appendChild(f);f.addEventListener('submit',function(ev){ev.preventDefault();var em=inp.value.trim();m.textContent='...';fetch(${JSON.stringify(endpoint)},{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em})}).then(function(r){return r.json()}).then(function(d){m.textContent=d.message||(d.ok?'Subscribed!':'Error');if(d.ok)f.reset();}).catch(function(){m.textContent='Network error';});});});})();`;
}

function getQuery(input: unknown, reqUrl: string): Record<string, string> {
	const out: Record<string, string> = {};
	try {
		const u = new URL(reqUrl);
		u.searchParams.forEach((v, k) => {
			if (v) out[k] = v;
		});
	} catch {
		// ignore
	}
	if (input && typeof input === "object" && !Array.isArray(input)) {
		for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
			if (typeof v === "string" && v) out[k] = v;
		}
	}
	return out;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, subs, settings] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listSubscribers(ctx),
		loadSettings(ctx),
	]);
	const dict = NEWSLETTER_LITE_MESSAGES[locale] || NEWSLETTER_LITE_MESSAGES.en;
	const t = (key: NewsletterLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || NEWSLETTER_LITE_MESSAGES.en[key], vars);

	const active = subs.filter((s) => s.status === "active");
	const pending = subs.filter((s) => s.status === "pending");
	const unsub = subs.filter((s) => s.status === "unsubscribed");

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-newsletter-emailit-byok",
		checklist: [
			{ done: Boolean(settings.apiKey && settings.fromEmail), label: "Emailit BYOK", detail: settings.fromEmail || "Set API key & sender in Settings" },
			{ done: Boolean(settings.siteOrigin), label: "Site Origin", detail: settings.siteOrigin || "Set Public Site Origin in Settings" },
			{ done: active.length > 0, label: t("stats.active"), detail: `${active.length} active subscriber(s)` },
		],
		steps: [
			{ title: t("step1.title"), description: t("step1.desc") },
			{ title: t("step2.title"), description: t("step2.desc") },
			{ title: t("step3.title"), description: t("step3.desc") },
		],
		faq: [
			{ q: t("faq1.q"), a: t("faq1.a") },
			{ q: t("faq2.q"), a: t("faq2.a") },
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const columns: TableColumn[] = [
		{ key: "email", label: t("col.email") },
		{ key: "name", label: t("col.name") },
		{ key: "status", label: t("col.status"), format: "badge" },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = subs.slice(0, 100).map((s) => ({
		id: s.email,
		email: s.email,
		name: s.name || "-",
		status: s.status,
		deleteBtn: elements.button("delete_sub", t("btn.delete"), { style: "danger", value: s.email }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.total"), value: subs.length },
			{ label: t("stats.active"), value: active.length },
			{ label: t("stats.pending"), value: pending.length },
			{ label: t("stats.unsub"), value: unsub.length },
		]),
		...guideBlocks,
		blocks.header(t("embed.header")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(settings.siteOrigin) }),
		blocks.divider(),
		blocks.header(t("broadcast.header")),
		blocks.form({
			blockId: "broadcast_form",
			submit: { label: t("btn.send"), actionId: "send_broadcast" },
			fields: [
				elements.textInput("subject", t("field.subject"), { placeholder: t("field.subjectPh") }),
				elements.textInput("html", t("field.html"), { placeholder: t("field.htmlPh"), multiline: true }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "subscribers_table",
			columns,
			rows,
			pageActionId: "subscribers_page",
			emptyText: t("empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

async function runBroadcast(ctx: PluginContext, subject: string, html: string) {
	const settings = await loadSettings(ctx);
	if (!settings.apiKey || !settings.fromEmail) {
		return { ok: false, sent: 0, failed: 0, error: "Emailit API Key and Verified Sender Email are required." };
	}
	const secret = await ensureHmacSecret(ctx);
	const subs = (await listSubscribers(ctx)).filter((s) => s.status === "active").slice(0, 50);
	const fromHeader = settings.fromName ? `${settings.fromName} <${settings.fromEmail}>` : settings.fromEmail;
	const base = settings.siteOrigin || "https://your-site.com";
	let sent = 0;
	let failed = 0;
	for (const sub of subs) {
		const sig = await signToken(secret, "unsub", sub.email);
		const unsubUrl = `${base}/_emdash/api/plugins/newsletter-emailit-byok/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${sig}`;
		const fullHtml = `${stripDangerousEmailHtml(html)}<hr style="margin:24px 0;border:none;border-top:1px solid #e2e8f0"/><p style="font-size:12px;color:#64748b"><a href="${escapeHtml(unsubUrl)}">Unsubscribe</a></p>`;
		const res = await sendEmailit(ctx, settings.apiKey, fromHeader, sub.email, subject, fullHtml, unsubUrl);
		if (res.ok) sent++;
		else failed++;
	}
	return { ok: true, sent, failed };
}

const AddSubscriberSchema = z.object({
	email: z.string().email(),
	name: z.string().optional(),
	status: z.enum(["active", "pending"]).default("active"),
});
const EmailOnlySchema = z.object({ email: z.string().email() });
const BroadcastSchema = z.object({ subject: z.string().min(1), html: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => {
				const settings = await loadSettings(ctx);
				return pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8" },
					body: { kind: "text", value: buildEmbedScript(settings.siteOrigin) },
				});
			},
		}),
		subscribe: pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input || {}) as Record<string, unknown>;
				if (String(body.website || "").trim()) {
					return { ok: true, status: "active", message: "Thank you for subscribing!" };
				}
				const email = normalizeEmail(body.email);
				const name = String(body.name || "").trim().slice(0, 80);
				if (!EMAIL_RE.test(email) || email.length > 200) {
					return { ok: false, message: "Please enter a valid email address." };
				}
				const cooldownUntil = await ctx.kv.get<number>(`${KV_COOLDOWN_PREFIX}${email}`);
				if (typeof cooldownUntil === "number" && cooldownUntil > Date.now()) {
					return { ok: true, status: "pending", message: "A confirmation email was recently sent. Please check your inbox." };
				}
				const settings = await loadSettings(ctx);
				const now = new Date().toISOString();
				const needConfirm = settings.doubleOptIn && Boolean(settings.apiKey && settings.fromEmail);
				const rec: SubscriberRecord = {
					email,
					name,
					status: needConfirm ? "pending" : "active",
					createdAt: now,
					updatedAt: now,
				};
				await ctx.kv.set(`${KV_SUB_PREFIX}${email}`, rec);
				if (needConfirm) {
					await ctx.kv.set(`${KV_COOLDOWN_PREFIX}${email}`, Date.now() + 5 * 60 * 1000);
					const secret = await ensureHmacSecret(ctx);
					const sig = await signToken(secret, "confirm", email);
					const base = settings.siteOrigin || "https://your-site.com";
					const confirmUrl = `${base}/_emdash/api/plugins/newsletter-emailit-byok/confirm?email=${encodeURIComponent(email)}&sig=${sig}`;
					const fromHeader = settings.fromName ? `${settings.fromName} <${settings.fromEmail}>` : settings.fromEmail;
					await sendEmailit(
						ctx,
						settings.apiKey,
						fromHeader,
						email,
						"Confirm your subscription",
						`<p>Please confirm your subscription by clicking below:</p><p><a href="${escapeHtml(confirmUrl)}">Confirm Subscription</a></p>`,
					);
					return { ok: true, status: "pending", message: "Please check your inbox to confirm your subscription." };
				}
				return { ok: true, status: "active", message: "Thank you for subscribing!" };
			},
		}),
		confirm: pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async (routeCtx, ctx) => {
				const q = getQuery(routeCtx.input, routeCtx.request.url);
				const email = normalizeEmail(q.email);
				const sig = String(q.sig || "");
				const secret = await ensureHmacSecret(ctx);
				if (!EMAIL_RE.test(email) || !(await verifyToken(secret, "confirm", email, sig))) {
					return pluginResponse({
						status: 400,
						headers: { "content-type": "text/plain; charset=utf-8" },
						body: { kind: "text", value: "Invalid or expired confirmation link." },
					});
				}
				const existing = await ctx.kv.get<SubscriberRecord>(`${KV_SUB_PREFIX}${email}`);
				const now = new Date().toISOString();
				await ctx.kv.set(`${KV_SUB_PREFIX}${email}`, {
					email,
					name: existing?.name || "",
					status: "active",
					createdAt: existing?.createdAt || now,
					updatedAt: now,
				});
				return pluginResponse({
					status: 200,
					headers: { "content-type": "text/plain; charset=utf-8" },
					body: { kind: "text", value: "Subscription confirmed! Thank you." },
				});
			},
		}),
		unsubscribe: pluginRoute({
			public: true,
			methods: ["GET", "POST"],
			request: { body: "none" },
			response: "raw",
			handler: async (routeCtx, ctx) => {
				const q = getQuery(routeCtx.input, routeCtx.request.url);
				const email = normalizeEmail(q.email);
				const sig = String(q.sig || "");
				const secret = await ensureHmacSecret(ctx);
				if (!EMAIL_RE.test(email) || !(await verifyToken(secret, "unsub", email, sig))) {
					return pluginResponse({
						status: 400,
						headers: { "content-type": "text/plain; charset=utf-8" },
						body: { kind: "text", value: "Invalid unsubscribe link." },
					});
				}
				const existing = await ctx.kv.get<SubscriberRecord>(`${KV_SUB_PREFIX}${email}`);
				if (existing) {
					await ctx.kv.set(`${KV_SUB_PREFIX}${email}`, {
						...existing,
						status: "unsubscribed",
						updatedAt: new Date().toISOString(),
					});
				}
				return pluginResponse({
					status: 200,
					headers: { "content-type": "text/plain; charset=utf-8" },
					body: { kind: "text", value: "You have been unsubscribed." },
				});
			},
		}),
		admin: pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const interaction = (routeCtx.input || {}) as BlockInteraction;
				const guideRes = await handleGuideKitAction(interaction, ctx, 3);
				if (guideRes.handled) return renderAdmin(routeCtx, ctx);

				const locale = await resolveSandboxUiLocale(routeCtx, ctx);
				const dict = NEWSLETTER_LITE_MESSAGES[locale] || NEWSLETTER_LITE_MESSAGES.en;
				const t = (key: NewsletterLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || NEWSLETTER_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "send_broadcast") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const subject = String(vals.subject || "").trim();
					const html = String(vals.html || "").trim();
					if (!subject || !html) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const res = await runBroadcast(ctx, subject, html);
					if (!res.ok) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.needKey"), type: "error" });
					}
					return renderAdmin(routeCtx, ctx, {
						message: t("toast.sent", { sent: res.sent, failed: res.failed }),
						type: "success",
					});
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_sub") {
					const email = normalizeEmail(interaction.value);
					if (email) {
						await ctx.kv.delete(`${KV_SUB_PREFIX}${email}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { email }), type: "info" });
					}
				}

				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-subscribers": pluginRoute({
			public: false,
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ subscribers: await listSubscribers(ctx) }),
		}),
		"mcp-add-subscriber": pluginRoute({
			public: false,
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = AddSubscriberSchema.parse(routeCtx.input || {});
				const email = normalizeEmail(parsed.email);
				const now = new Date().toISOString();
				const rec: SubscriberRecord = {
					email,
					name: String(parsed.name || "").trim(),
					status: parsed.status,
					createdAt: now,
					updatedAt: now,
				};
				await ctx.kv.set(`${KV_SUB_PREFIX}${email}`, rec);
				return { ok: true, subscriber: rec };
			},
		}),
		"mcp-unsubscribe": pluginRoute({
			public: false,
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { email } = EmailOnlySchema.parse(routeCtx.input || {});
				const clean = normalizeEmail(email);
				const existing = await ctx.kv.get<SubscriberRecord>(`${KV_SUB_PREFIX}${clean}`);
				if (existing) {
					await ctx.kv.set(`${KV_SUB_PREFIX}${clean}`, { ...existing, status: "unsubscribed", updatedAt: new Date().toISOString() });
				}
				return { ok: true, email: clean };
			},
		}),
		"mcp-send-broadcast": pluginRoute({
			public: false,
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { subject, html } = BroadcastSchema.parse(routeCtx.input || {});
				return runBroadcast(ctx, subject, html);
			},
		}),
		"mcp-get-stats": pluginRoute({
			public: false,
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const subs = await listSubscribers(ctx);
				return {
					total: subs.length,
					active: subs.filter((s) => s.status === "active").length,
					pending: subs.filter((s) => s.status === "pending").length,
					unsubscribed: subs.filter((s) => s.status === "unsubscribed").length,
				};
			},
		}),
	},
	mcp: {
		tools: {
			list_subscribers: {
				description: "List all newsletter subscribers stored in plugin KV.",
				route: "mcp-list-subscribers",
				input: EmptySchema,
				destructive: false,
			},
			add_subscriber: {
				description: "Add or update a newsletter subscriber.",
				route: "mcp-add-subscriber",
				input: AddSubscriberSchema,
				destructive: false,
			},
			unsubscribe: {
				description: "Mark a subscriber email as unsubscribed.",
				route: "mcp-unsubscribe",
				input: EmailOnlySchema,
				destructive: true,
			},
			send_broadcast: {
				description: "Send an HTML broadcast email via Emailit BYOK to active subscribers (up to 50 per call).",
				route: "mcp-send-broadcast",
				input: BroadcastSchema,
				destructive: true,
			},
			get_stats: {
				description: "Get subscriber counts by status (total, active, pending, unsubscribed).",
				route: "mcp-get-stats",
				input: EmptySchema,
				destructive: false,
			},
		},
	},
};

export default plugin;
