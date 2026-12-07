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
import { WEBINAR_LITE_MESSAGES, type WebinarLiteMsgKey } from "./i18n-messages.js";

const KV_WEBINAR_PREFIX = "webinar:";
const KV_REG_PREFIX = "reg:";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface WebinarRecord {
	slug: string;
	title: string;
	videoUrl: string;
	ctaDelayMinutes: number;
	ctaLabel: string;
	ctaUrl: string;
	updatedAt: string;
}

export interface RegistrantRecord {
	slug: string;
	email: string;
	name: string;
	registeredAt: string;
}

function makeSlug(raw: string): string {
	const clean = raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
	if (clean) return clean;
	const bytes = new Uint8Array(4);
	crypto.getRandomValues(bytes);
	return `webinar-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function isHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

async function listWebinars(ctx: PluginContext): Promise<WebinarRecord[]> {
	const entries = await ctx.kv.list(KV_WEBINAR_PREFIX);
	const out: WebinarRecord[] = [];
	for (const e of entries) {
		const v = e.value as WebinarRecord | null;
		if (v && typeof v.slug === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function listRegistrants(ctx: PluginContext, slug?: string): Promise<RegistrantRecord[]> {
	const prefix = slug ? `${KV_REG_PREFIX}${slug}:` : KV_REG_PREFIX;
	const entries = await ctx.kv.list(prefix);
	const out: RegistrantRecord[] = [];
	for (const e of entries) {
		const v = e.value as RegistrantRecord | null;
		if (v && typeof v.email === "string") out.push(v);
	}
	out.sort((a, b) => String(b.registeredAt || "").localeCompare(String(a.registeredAt || "")));
	return out;
}

async function getSiteOrigin(ctx: PluginContext): Promise<string> {
	const raw = await ctx.settings.get<string>("siteOrigin").catch(() => "");
	return String(raw || "").trim().replace(/\/+$/, "");
}

function buildEmbedCode(origin: string, slug: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-webinar="${slug || "demo"}"></div>\n<script src="${base}/_emdash/api/plugins/evergreen-webinar-lite/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	const base = origin;
	return `(function(){function isSafeUrl(u){try{var p=new URL(String(u||''));return p.protocol==='https:'||p.protocol==='http:';}catch(e){return false;}}document.querySelectorAll('[data-emdash-webinar]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=el.getAttribute('data-emdash-webinar')||'';if(!slug)return;fetch(${JSON.stringify(base)}+'/_emdash/api/plugins/evergreen-webinar-lite/public-webinar?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){if(!d||!d.webinar){el.textContent='Webinar not found.';return;}var w=d.webinar;el.textContent='';var box=document.createElement('div');box.style.cssText='max-width:720px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;font-family:system-ui,sans-serif';var h3=document.createElement('h3');h3.style.margin='0 0 12px';h3.textContent=String(w.title||'');box.appendChild(h3);var f=document.createElement('form');f.style.cssText='display:flex;flex-wrap:wrap;gap:8px';var nInp=document.createElement('input');nInp.name='name';nInp.placeholder='Name';nInp.style.cssText='flex:1;min-width:140px;padding:10px;border:1px solid #cbd5e1;border-radius:8px';var eInp=document.createElement('input');eInp.name='email';eInp.type='email';eInp.required=true;eInp.placeholder='you@example.com';eInp.style.cssText='flex:1;min-width:180px;padding:10px;border:1px solid #cbd5e1;border-radius:8px';var btn=document.createElement('button');btn.type='submit';btn.style.cssText='padding:10px 18px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-weight:600;cursor:pointer';btn.textContent='Watch Now';f.appendChild(nInp);f.appendChild(eInp);f.appendChild(btn);box.appendChild(f);var room=document.createElement('div');room.style.cssText='display:none;margin-top:16px';box.appendChild(room);el.appendChild(box);f.addEventListener('submit',function(ev){ev.preventDefault();fetch(${JSON.stringify(base)}+'/_emdash/api/plugins/evergreen-webinar-lite/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:slug,name:nInp.value,email:eInp.value})}).then(function(r){return r.json()}).then(function(){f.style.display='none';room.style.display='block';room.textContent='';var isMp4=/\\.mp4(\\?|$)/i.test(w.videoUrl);if(isSafeUrl(w.videoUrl)){if(isMp4){var v=document.createElement('video');v.controls=true;v.autoplay=true;v.style.cssText='width:100%;border-radius:10px';v.src=w.videoUrl;room.appendChild(v);}else{var ifr=document.createElement('iframe');ifr.style.cssText='width:100%;aspect-ratio:16/9;border:0;border-radius:10px';ifr.allowFullscreen=true;ifr.setAttribute('referrerpolicy','strict-origin-when-cross-origin');ifr.src=w.videoUrl;room.appendChild(ifr);}}if(isSafeUrl(w.ctaUrl)){var ctaBox=document.createElement('div');ctaBox.style.cssText='display:none;margin-top:16px;text-align:center';var a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.style.cssText='display:inline-block;padding:12px 24px;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;text-decoration:none';a.href=w.ctaUrl;a.textContent=w.ctaLabel||'Special Offer';ctaBox.appendChild(a);room.appendChild(ctaBox);setTimeout(function(){ctaBox.style.display='block';},Math.max(0,Number(w.ctaDelayMinutes)||0)*60000);}});});});});})();`;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, webinars, registrants, origin] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listWebinars(ctx),
		listRegistrants(ctx),
		getSiteOrigin(ctx),
	]);
	const dict = WEBINAR_LITE_MESSAGES[locale] || WEBINAR_LITE_MESSAGES.en;
	const t = (key: WebinarLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || WEBINAR_LITE_MESSAGES.en[key], vars);

	const latestSlug = webinars[0]?.slug || "demo";
	const regCountBySlug = new Map<string, number>();
	for (const r of registrants) {
		regCountBySlug.set(r.slug, (regCountBySlug.get(r.slug) || 0) + 1);
	}

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-evergreen-webinar-lite",
		checklist: [
			{ done: Boolean(origin), label: "Site Origin", detail: origin || "Set Public Site Origin in Settings" },
			{ done: webinars.length > 0, label: t("stats.webinars"), detail: `${webinars.length} webinar(s)` },
			{ done: registrants.length > 0, label: t("stats.registrants"), detail: `${registrants.length} registrant(s)` },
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
		{ key: "title", label: t("col.title") },
		{ key: "cta", label: t("col.cta"), format: "badge" },
		{ key: "regs", label: t("col.regs") },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = webinars.map((w) => ({
		id: w.slug,
		title: `${w.title} (${w.slug})`,
		cta: `${w.ctaDelayMinutes}m`,
		regs: String(regCountBySlug.get(w.slug) || 0),
		deleteBtn: elements.button("delete_webinar", t("btn.delete"), { style: "danger", value: w.slug }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.webinars"), value: webinars.length },
			{ label: t("stats.registrants"), value: registrants.length },
		]),
		...guideBlocks,
		blocks.header(t("embed.header")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(origin, latestSlug) }),
		blocks.divider(),
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "webinar_form",
			submit: { label: t("form.submit"), actionId: "save_webinar" },
			fields: [
				elements.textInput("title", t("field.title"), { placeholder: t("field.titlePh") }),
				elements.textInput("videoUrl", t("field.videoUrl"), { placeholder: t("field.videoUrlPh") }),
				elements.numberInput("ctaDelayMinutes", t("field.ctaDelay"), { initialValue: 5, min: 0, max: 180 }),
				elements.textInput("ctaLabel", t("field.ctaLabel"), { placeholder: t("field.ctaLabelPh") }),
				elements.textInput("ctaUrl", t("field.ctaUrl"), { placeholder: t("field.ctaUrlPh") }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "webinars_table",
			columns,
			rows,
			pageActionId: "webinars_page",
			emptyText: t("empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertWebinarSchema = z.object({
	slug: z.string().optional(),
	title: z.string().min(1),
	videoUrl: z.string().url(),
	ctaDelayMinutes: z.number().int().min(0).max(180).default(5),
	ctaLabel: z.string().default("Claim Offer"),
	ctaUrl: z.string().default(""),
});
const ListRegistrantsSchema = z.object({ slug: z.string().optional() });
const EmbedCodeSchema = z.object({ slug: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-webinar": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (routeCtx, ctx) => {
				let slug = "";
				try {
					slug = new URL(routeCtx.request.url).searchParams.get("slug") || "";
				} catch {
					// ignore
				}
				if (!slug && routeCtx.input && typeof routeCtx.input === "object") {
					slug = String((routeCtx.input as Record<string, unknown>).slug || "");
				}
				const webinar = slug ? await ctx.kv.get<WebinarRecord>(`${KV_WEBINAR_PREFIX}${slug}`) : null;
				return { webinar: webinar || null };
			},
		}),
		register: pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input || {}) as Record<string, unknown>;
				const slug = String(body.slug || "").trim();
				const email = String(body.email || "").trim().toLowerCase();
				const name = String(body.name || "").trim().slice(0, 80);
				if (!slug || !EMAIL_RE.test(email)) {
					return { ok: false, error: "Valid slug and email are required." };
				}
				const webinar = await ctx.kv.get<WebinarRecord>(`${KV_WEBINAR_PREFIX}${slug}`);
				if (!webinar) return { ok: false, error: "Webinar not found." };
				const rec: RegistrantRecord = { slug, email, name, registeredAt: new Date().toISOString() };
				await ctx.kv.set(`${KV_REG_PREFIX}${slug}:${email}`, rec);
				return { ok: true, webinar };
			},
		}),
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => {
				const origin = await getSiteOrigin(ctx);
				return pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8" },
					body: { kind: "text", value: buildEmbedScript(origin) },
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
				const dict = WEBINAR_LITE_MESSAGES[locale] || WEBINAR_LITE_MESSAGES.en;
				const t = (key: WebinarLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || WEBINAR_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "save_webinar") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					const videoUrl = String(vals.videoUrl || "").trim();
					if (!title || !isHttpUrl(videoUrl)) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const slug = makeSlug(title);
					const rec: WebinarRecord = {
						slug,
						title,
						videoUrl,
						ctaDelayMinutes: Math.max(0, Math.min(180, Number(vals.ctaDelayMinutes) || 0)),
						ctaLabel: String(vals.ctaLabel || "Claim Offer").trim() || "Claim Offer",
						ctaUrl: isHttpUrl(String(vals.ctaUrl || "").trim()) ? String(vals.ctaUrl).trim() : "",
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_WEBINAR_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title, slug }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_webinar") {
					const slug = String(interaction.value || "").trim();
					if (slug) {
						await ctx.kv.delete(`${KV_WEBINAR_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-webinars": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ webinars: await listWebinars(ctx) }),
		}),
		"mcp-upsert-webinar": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertWebinarSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: WebinarRecord = { ...parsed, slug, updatedAt: new Date().toISOString() };
				await ctx.kv.set(`${KV_WEBINAR_PREFIX}${slug}`, rec);
				return { ok: true, webinar: rec };
			},
		}),
		"mcp-list-registrants": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = ListRegistrantsSchema.parse(routeCtx.input || {});
				return { registrants: await listRegistrants(ctx, slug) };
			},
		}),
		"mcp-get-embed": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = EmbedCodeSchema.parse(routeCtx.input || {});
				const origin = await getSiteOrigin(ctx);
				return { embedHtml: buildEmbedCode(origin, slug) };
			},
		}),
	},
	mcp: {
		tools: {
			list_webinars: {
				description: "List all configured evergreen webinars.",
				route: "mcp-list-webinars",
				input: EmptySchema,
			},
			upsert_webinar: {
				description: "Create or update an evergreen webinar with video URL and timed CTA settings.",
				route: "mcp-upsert-webinar",
				input: UpsertWebinarSchema,
			},
			list_registrants: {
				description: "List webinar registrants (optionally filtered by webinar slug).",
				route: "mcp-list-registrants",
				input: ListRegistrantsSchema,
			},
			get_embed_code: {
				description: "Generate the 1-line HTML embed snippet for a specific webinar slug.",
				route: "mcp-get-embed",
				input: EmbedCodeSchema,
			},
		},
	},
};

export default plugin;
