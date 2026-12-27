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
import { SKILLS_HUB_LITE_MESSAGES, type SkillsHubLiteMsgKey } from "./i18n-messages.js";

const KV_SKILL_PREFIX = "skill:";
const KV_LEAD_PREFIX = "lead:";
const KV_UNIQUE_PREFIX = "uniq:";
const KV_HMAC_KEY = "hmac_secret";
const KV_BLOCKED_COUNT = "stats:blocked_count";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const DISPOSABLE_DOMAINS = new Set([
	"mailinator.com",
	"10minutemail.com",
	"guerrillamail.com",
	"yopmail.com",
	"tempmail.com",
	"trashmail.com",
	"sharklasers.com",
	"getnada.com",
	"dispostable.com",
	"maildrop.cc",
]);

export interface SandboxSkillRecord {
	slug: string;
	title: string;
	category: string;
	platform: "muse" | "claude" | "chatgpt" | "gemini";
	demoVideoUrl: string;
	skillMdContent: string;
	lineCount: number;
	sha256Hash: string;
	unlockCount: number;
	updatedAt: string;
}

export interface SandboxLeadLogRecord {
	id: string;
	email: string;
	skillSlug: string;
	status: "verified" | "pending" | "blocked";
	verifyReason: string;
	createdAt: string;
	verifiedAt: string;
}

export function sanitizeSlug(raw: unknown): string {
	return String(raw || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 64);
}

export function normalizePlatform(raw: unknown): "muse" | "claude" | "chatgpt" | "gemini" {
	const v = String(raw || "claude").trim().toLowerCase();
	if (v === "muse" || v === "claude" || v === "chatgpt" || v === "gemini") return v;
	return "claude";
}

function isSafeHttpUrl(raw: unknown): string {
	const s = String(raw || "").trim();
	if (!s) return "";
	try {
		const u = new URL(s);
		if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
	} catch {}
	return "";
}

function normalizeEmail(raw: unknown): string {
	return String(raw || "").trim().toLowerCase();
}

function escapeHtml(raw: string): string {
	return String(raw || "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

export function sliceSkillPreview(content: string, visibleLimit = 6) {
	const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
	const totalLines = lines.length;
	const visible = lines.slice(0, visibleLimit).join("\n");
	const hiddenCount = Math.max(0, totalLines - visibleLimit);
	return { visible, totalLines, hiddenCount };
}

export async function computeSha256Hex(text: string): Promise<string> {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text || "")));
	return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function ensureHmacSecret(ctx: PluginContext): Promise<string> {
	const existing = await ctx.kv.get<string>(KV_HMAC_KEY);
	if (typeof existing === "string" && existing.length >= 24) return existing;
	const bytes = new Uint8Array(24);
	crypto.getRandomValues(bytes);
	const secret = `skhl_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
	await ctx.kv.set(KV_HMAC_KEY, secret);
	return secret;
}

function toBase64Url(str: string): string {
	const bytes = new TextEncoder().encode(str);
	let bin = "";
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64: string): string {
	const pad = b64.replace(/-/g, "+").replace(/_/g, "/");
	const bin = atob(pad);
	const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
	return new TextDecoder().decode(bytes);
}

async function signUnlockToken(secret: string, slug: string, email: string, expMs: number): Promise<string> {
	const payload = toBase64Url(JSON.stringify({ s: slug, e: email, x: expMs }));
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
	const hex = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
	return `${payload}.${hex}`;
}

async function verifyUnlockToken(secret: string, token: string): Promise<{ slug: string; email: string } | null> {
	const parts = String(token || "").trim().split(".");
	if (parts.length !== 2) return null;
	const [payload, hex] = parts;
	if (!payload || !hex || hex.length !== 64) return null;
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
	const expected = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
	let diff = 0;
	for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ hex.charCodeAt(i);
	if (diff !== 0) return null;
	try {
		const decoded = JSON.parse(fromBase64Url(payload)) as { s?: string; e?: string; x?: number };
		if (!decoded.s || !decoded.e || !decoded.x || Date.now() > decoded.x) return null;
		return { slug: sanitizeSlug(decoded.s), email: normalizeEmail(decoded.e) };
	} catch {
		return null;
	}
}

export async function verifyEmailRisk(
	email: string,
	options: { apiKey?: string; strictness?: string },
): Promise<{ allowed: boolean; reason: string }> {
	const clean = normalizeEmail(email);
	if (!EMAIL_RE.test(clean)) return { allowed: false, reason: "invalid_syntax" };
	const domain = clean.split("@")[1] || "";
	if (!domain || DISPOSABLE_DOMAINS.has(domain)) {
		return { allowed: false, reason: "disposable_domain" };
	}

	const apiKey = String(options.apiKey || "").trim();
	if (!apiKey) {
		return { allowed: true, reason: "local_blacklist_pass" };
	}

	const strict = String(options.strictness || "strict").toLowerCase() !== "standard";
	try {
		const res = await fetch("https://api.emailit.com/v1/verification", {
			method: "POST",
			headers: {
				authorization: `Bearer ${apiKey}`,
				"content-type": "application/json",
			},
			body: JSON.stringify({ email: clean }),
		});
		if (!res.ok) return { allowed: true, reason: `verify_http_${res.status}_fallback` };
		const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
		const status = String(data.status || data.result || "").toLowerCase();
		const risk = String(data.risk || "").toLowerCase();
		if (data.disposable === true || status === "disposable") {
			return { allowed: false, reason: "emailit_disposable" };
		}
		if (status === "invalid" || status === "undeliverable" || risk === "high") {
			return { allowed: false, reason: `emailit_${status || risk}` };
		}
		if (strict && (status === "risky" || status === "catch_all" || status === "unknown")) {
			return { allowed: false, reason: `emailit_strict_${status}` };
		}
		return { allowed: true, reason: `emailit_${status || "valid"}` };
	} catch {
		return { allowed: true, reason: "verify_network_fallback" };
	}
}

async function getConfig(ctx: PluginContext) {
	const [emailitApiKey, fromEmail, fromName, siteOrigin, verifyStrictness, recommendedUrl, recommendedLabel] =
		await Promise.all([
			ctx.settings.get<string>("emailitApiKey").catch(() => ""),
			ctx.settings.get<string>("fromEmail").catch(() => ""),
			ctx.settings.get<string>("fromName").catch(() => "Skills Hub"),
			ctx.settings.get<string>("siteOrigin").catch(() => ""),
			ctx.settings.get<string>("verifyStrictness").catch(() => "strict"),
			ctx.settings.get<string>("recommendedUrl").catch(() => ""),
			ctx.settings.get<string>("recommendedLabel").catch(() => "Explore Pro Automation Bundle"),
		]);
	return {
		emailitApiKey: String(emailitApiKey || "").trim(),
		fromEmail: String(fromEmail || "").trim(),
		fromName: String(fromName || "Skills Hub").trim() || "Skills Hub",
		siteOrigin: isSafeHttpUrl(siteOrigin) ? String(siteOrigin).replace(/\/+$/, "") : "https://your-site.com",
		verifyStrictness: String(verifyStrictness || "strict").trim() || "strict",
		recommendedUrl: isSafeHttpUrl(recommendedUrl),
		recommendedLabel: String(recommendedLabel || "Explore Pro Automation Bundle").trim(),
	};
}

async function listSkills(ctx: PluginContext): Promise<SandboxSkillRecord[]> {
	const entries = await ctx.kv.list(KV_SKILL_PREFIX);
	const out: SandboxSkillRecord[] = [];
	for (const e of entries) {
		const v = e.value as SandboxSkillRecord | null;
		if (v && v.slug && v.title) out.push(v);
	}
	return out.sort((a, b) => Number(b.unlockCount || 0) - Number(a.unlockCount || 0) || b.updatedAt.localeCompare(a.updatedAt));
}

async function listLeads(ctx: PluginContext): Promise<SandboxLeadLogRecord[]> {
	const entries = await ctx.kv.list(KV_LEAD_PREFIX);
	const out: SandboxLeadLogRecord[] = [];
	for (const e of entries) {
		const v = e.value as SandboxLeadLogRecord | null;
		if (v && v.email) out.push(v);
	}
	return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
}

function buildEmbedSnippet(origin: string): string {
	const base = isSafeHttpUrl(origin) || "https://your-site.com";
	return [
		"<!-- Paste anywhere on your page -->",
		"<div data-emdash-skills=\"all\"></div>",
		`<script defer src="${base}/_emdash/api/plugins/skills-hub-lite/embed-js"></script>`,
	].join("\n");
}

const EMBED_SCRIPT_JS = `(function(){
if(window.__emdashSkillsHubLite)return;window.__emdashSkillsHubLite=true;
var API="/_emdash/api/plugins/skills-hub-lite";
function el(t,c,x){var n=document.createElement(t);if(c)n.style.cssText=c;if(x!=null)n.textContent=String(x);return n;}
function render(h,items){
h.textContent="";var w=el("div","font-family:system-ui,sans-serif;max-width:960px;margin:20px auto;display:grid;gap:16px;");
if(!items.length){w.appendChild(el("div","padding:20px;border:1px dashed #cbd5e1;border-radius:12px;text-align:center;color:#475569;","No AI skills published yet."));h.appendChild(w);return;}
items.forEach(function(it){
var card=el("section","border:1px solid #e2e8f0;border-radius:14px;padding:20px;background:#fff;box-shadow:0 6px 18px rgba(15,23,42,.05);");
var top=el("div","display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px;");
top.appendChild(el("h3","margin:0;font-size:19px;color:#0f172a;",it.title));
top.appendChild(el("span","padding:4px 10px;border-radius:999px;background:#ecfdf5;color:#065f46;font-size:12px;font-weight:700;",(it.platform||"ai").toUpperCase()+" · "+it.unlockCount+" verified · SHA-256 "+String(it.sha256Hash||"").slice(0,12)));
card.appendChild(top);
if(it.demoVideoUrl){
var vw=el("div","margin:8px 0 12px;");
if(/\\.mp4(\\?|$)/i.test(it.demoVideoUrl)){var v=document.createElement("video");v.controls=true;v.preload="metadata";v.src=it.demoVideoUrl;v.style.cssText="width:100%;max-height:340px;border-radius:10px;background:#020617;";vw.appendChild(v);}
else{var a=el("a","display:inline-block;padding:8px 12px;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-size:13px;font-weight:600;text-decoration:none;","Watch Demo Video ->");a.href=it.demoVideoUrl;a.target="_blank";a.rel="noopener noreferrer";vw.appendChild(a);}
card.appendChild(vw);
}
var cb=el("div","border-radius:12px;background:#0f172a;color:#e2e8f0;padding:14px;font-family:monospace;font-size:13px;line-height:1.5;overflow:hidden;");
cb.appendChild(el("pre","margin:0;white-space:pre-wrap;",it.previewLines||""));
if(it.hiddenCount>0){cb.appendChild(el("div","margin-top:8px;padding:12px;border-radius:8px;background:rgba(15,23,42,.88);border:1px solid rgba(52,211,153,.4);color:#a7f3d0;text-align:center;font-family:system-ui,sans-serif;font-weight:600;","Locked ("+it.lineCount+" lines total, +"+it.hiddenCount+" hidden) — Enter a real Email below to unlock"));}
card.appendChild(cb);
var f=el("form","margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;");
var inp=document.createElement("input");inp.type="email";inp.required=true;inp.placeholder="you@company.com";inp.style.cssText="flex:1;min-width:210px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;";
var btn=el("button","padding:10px 16px;border:none;border-radius:8px;background:#059669;color:#fff;font-weight:700;cursor:pointer;","Send Free Unlock Link");btn.type="submit";
var msg=el("div","width:100%;font-size:13px;margin-top:4px;color:#475569;","");
f.appendChild(inp);f.appendChild(btn);f.appendChild(msg);
f.addEventListener("submit",function(ev){
ev.preventDefault();btn.disabled=true;msg.textContent="Verifying via Emailit Verify...";
fetch(API+"/public-request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({slug:it.slug,email:inp.value})})
.then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d};});})
.then(function(res){
btn.disabled=false;
if(!res.ok||!res.d.ok){msg.style.color="#dc2626";msg.textContent=res.d.message||"Blocked by Emailit Verify.";return;}
msg.style.color="#059669";msg.textContent=res.d.message||"Unlock link ready!";
if(res.d.previewUnlockUrl){var lk=el("a","display:inline-block;margin-left:8px;color:#0284c7;font-weight:700;","Open Unlock Page ->");lk.href=res.d.previewUnlockUrl;msg.appendChild(lk);}
}).catch(function(){btn.disabled=false;msg.textContent="Request error.";});
});
card.appendChild(f);w.appendChild(card);
});
h.appendChild(w);
}
function boot(){var hs=document.querySelectorAll("[data-emdash-skills]");if(!hs.length)return;fetch(API+"/public-catalog").then(function(r){return r.json();}).then(function(d){hs.forEach(function(h){render(h,(d&&d.items)||[]);});}).catch(function(){});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();`;

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "info" | "error" },
): Promise<BlockResponse> {
	const [locale, guideState, skills, leads, cfg, blockedCount] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listSkills(ctx),
		listLeads(ctx),
		getConfig(ctx),
		ctx.kv.get<number>(KV_BLOCKED_COUNT).catch(() => 0),
	]);

	const dict = SKILLS_HUB_LITE_MESSAGES[locale] || SKILLS_HUB_LITE_MESSAGES.en;
	const t = (key: SkillsHubLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || SKILLS_HUB_LITE_MESSAGES.en[key], vars);

	const totalUnlocks = skills.reduce((sum, s) => sum + Number(s.unlockCount || 0), 0);
	const verifiedLeads = leads.filter((l) => l.status === "verified").length;

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-skills-hub-lite",
		checklist: [
			{ done: Boolean(cfg.emailitApiKey && cfg.fromEmail), label: "Emailit BYOK", detail: cfg.fromEmail || "Optional key in Settings" },
			{ done: skills.length > 0, label: t("kpi.skills"), detail: `${skills.length} skill(s)` },
			{ done: verifiedLeads > 0, label: t("kpi.leads"), detail: `${verifiedLeads} verified` },
		],
		steps: [
			{ title: t("guide.step1"), description: t("guide.step1") },
			{ title: t("guide.step2"), description: t("guide.step2") },
			{ title: t("guide.step3"), description: t("guide.step3") },
		],
		faq: [
			{ q: t("faq1.q"), a: t("faq1.a") },
			{ q: t("faq2.q"), a: t("faq2.a") },
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const skillColumns: TableColumn[] = [
		{ key: "slug", label: t("skills.colSlug"), format: "badge" },
		{ key: "title", label: t("skills.colTitle") },
		{ key: "platform", label: t("skills.colPlatform"), format: "badge" },
		{ key: "hash", label: t("skills.colHash") },
		{ key: "unlocks", label: t("skills.colUnlocks"), format: "badge" },
		{ key: "deleteBtn", label: t("delete.btn"), format: "element" },
	];

	const skillRows = skills.map((s) => ({
		id: s.slug,
		slug: s.slug,
		title: s.title,
		platform: s.platform,
		hash: s.sha256Hash.slice(0, 12),
		unlocks: String(s.unlockCount || 0),
		deleteBtn: elements.button("delete_skill", t("delete.btn"), { style: "danger", value: s.slug }),
	}));

	const leadColumns: TableColumn[] = [
		{ key: "email", label: t("leads.colEmail") },
		{ key: "skillSlug", label: t("leads.colSkill"), format: "badge" },
		{ key: "status", label: t("leads.colStatus"), format: "badge" },
		{ key: "verifyReason", label: t("leads.colReason") },
	];

	const pageBlocks: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("kpi.skills"), value: skills.length },
			{ label: t("kpi.unlocks"), value: totalUnlocks },
			{ label: t("kpi.leads"), value: verifiedLeads },
			{ label: t("kpi.blocked"), value: Number(blockedCount || 0) },
		]),
		...guideBlocks,
		blocks.header(t("embed.heading")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedSnippet(cfg.siteOrigin) }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_threads_preset", t("preset.threads"), { style: "primary" }),
			elements.button("load_seo_preset", t("preset.seo")),
		]),
		blocks.header(t("form.heading")),
		blocks.form({
			blockId: "skill_form",
			submit: { label: t("form.submit"), actionId: "save_skill" },
			fields: [
				elements.textInput("title", t("form.title"), { placeholder: "Threads Viral Hook Generator Skill" }),
				elements.textInput("slug", t("form.slug"), { placeholder: "threads-hook-skill" }),
				elements.textInput("category", t("form.category"), { placeholder: "Threads" }),
				elements.textInput("platform", t("form.platform"), { placeholder: "claude" }),
				elements.textInput("demoVideoUrl", t("form.videoUrl"), { placeholder: "https://example.com/demo.mp4" }),
				elements.textInput("skillMdContent", t("form.content"), { multiline: true, placeholder: "# SKILL.md\n..." }),
			],
		}),
		blocks.divider(),
		blocks.header(t("skills.heading")),
		blocks.table({
			blockId: "skills_table",
			columns: skillColumns,
			rows: skillRows,
			pageActionId: "skills_page",
			emptyText: t("skills.empty"),
		}),
		blocks.divider(),
		blocks.header(t("leads.heading")),
		blocks.table({
			blockId: "leads_table",
			columns: leadColumns,
			rows: leads.map((l) => ({
				id: l.id,
				email: l.email,
				skillSlug: l.skillSlug,
				status: l.status,
				verifyReason: l.verifyReason,
			})),
			pageActionId: "leads_page",
			emptyText: t("leads.empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertSkillSchema = z.object({
	slug: z.string().min(2).max(64),
	title: z.string().min(1).max(160),
	category: z.string().max(64).default("Workflow"),
	platform: z.enum(["muse", "claude", "chatgpt", "gemini"]).default("claude"),
	demoVideoUrl: z.string().max(400).optional().default(""),
	skillMdContent: z.string().min(10).max(50000),
});
const SlugSchema = z.object({ slug: z.string().min(2).max(64) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-catalog": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const skills = await listSkills(ctx);
				return {
					ok: true,
					items: skills.map((s) => {
						const preview = sliceSkillPreview(s.skillMdContent, 6);
						return {
							slug: s.slug,
							title: s.title,
							category: s.category,
							platform: s.platform,
							demoVideoUrl: s.demoVideoUrl,
							lineCount: preview.totalLines,
							hiddenCount: preview.hiddenCount,
							previewLines: preview.visible,
							sha256Hash: s.sha256Hash,
							unlockCount: s.unlockCount,
						};
					}),
				};
			},
		}),
		"public-request": pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input || {}) as Record<string, unknown>;
				const slug = sanitizeSlug(body.slug);
				const email = normalizeEmail(body.email);
				const skill = slug ? await ctx.kv.get<SandboxSkillRecord>(`${KV_SKILL_PREFIX}${slug}`) : null;
				if (!skill) {
					return pluginResponse({
						status: 404,
						headers: { "content-type": "application/json; charset=utf-8" },
						body: { kind: "text", value: JSON.stringify({ ok: false, message: "Skill not found." }) },
					});
				}
				const cfg = await getConfig(ctx);
				const check = await verifyEmailRisk(email, {
					apiKey: cfg.emailitApiKey,
					strictness: cfg.verifyStrictness,
				});
				const nowIso = new Date().toISOString();
				const leadId = `${slug}:${email}`;
				if (!check.allowed) {
					const prevBlocked = Number((await ctx.kv.get<number>(KV_BLOCKED_COUNT)) || 0);
					await ctx.kv.set(KV_BLOCKED_COUNT, prevBlocked + 1);
					await ctx.kv.set(`${KV_LEAD_PREFIX}${leadId}`, {
						id: leadId,
						email,
						skillSlug: slug,
						status: "blocked",
						verifyReason: check.reason,
						createdAt: nowIso,
						verifiedAt: "",
					});
					return pluginResponse({
						status: 400,
						headers: { "content-type": "application/json; charset=utf-8" },
						body: {
							kind: "text",
							value: JSON.stringify({
								ok: false,
								reason: check.reason,
								message: "Disposable or high-risk email blocked. Please use a valid Gmail or work email.",
							}),
						},
					});
				}

				const secret = await ensureHmacSecret(ctx);
				const token = await signUnlockToken(secret, slug, email, Date.now() + 72 * 3600 * 1000);
				const unlockUrl = `${cfg.siteOrigin}/_emdash/api/plugins/skills-hub-lite/public-unlock?token=${encodeURIComponent(token)}`;
				await ctx.kv.set(`${KV_LEAD_PREFIX}${leadId}`, {
					id: leadId,
					email,
					skillSlug: slug,
					status: "pending",
					verifyReason: check.reason,
					createdAt: nowIso,
					verifiedAt: "",
				});

				if (cfg.emailitApiKey && cfg.fromEmail) {
					const fromHeader = cfg.fromName ? `${cfg.fromName} <${cfg.fromEmail}>` : cfg.fromEmail;
					const html = `<p>Here is your 72-hour link to unlock <strong>${escapeHtml(skill.title)}</strong>:</p><p><a href="${escapeHtml(unlockUrl)}">Open Unlocked SKILL.md</a></p><p><small>Snapshot SHA-256: ${escapeHtml(skill.sha256Hash.slice(0, 12))}</small></p>`;
					await fetch("https://api.emailit.com/v1/emails", {
						method: "POST",
						headers: {
							authorization: `Bearer ${cfg.emailitApiKey}`,
							"content-type": "application/json",
						},
						body: JSON.stringify({
							from: fromHeader,
							to: email,
							subject: `Unlock: ${skill.title}`,
							html,
						}),
					}).catch(() => null);
					return { ok: true, message: "Verification passed! Check your inbox for the 72-hour unlock link." };
				}

				return {
					ok: true,
					message: "Preview verification passed! Open the 72-hour unlock page below.",
					previewUnlockUrl: `/_emdash/api/plugins/skills-hub-lite/public-unlock?token=${encodeURIComponent(token)}`,
				};
			},
		}),
		"public-unlock": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async (routeCtx, ctx) => {
				let token = "";
				try {
					token = String(new URL(routeCtx.request.url).searchParams.get("token") || "").trim();
				} catch {}
				const secret = await ensureHmacSecret(ctx);
				const verified = await verifyUnlockToken(secret, token);
				if (!verified) {
					return pluginResponse({
						status: 400,
						headers: { "content-type": "text/html; charset=utf-8" },
						body: { kind: "text", value: "<!doctype html><html><body style=\"font-family:system-ui;padding:48px;text-align:center\"><h2>Invalid or expired unlock token</h2><p>Please request a fresh link from the skill page.</p></body></html>" },
					});
				}
				const skill = await ctx.kv.get<SandboxSkillRecord>(`${KV_SKILL_PREFIX}${verified.slug}`);
				if (!skill) {
					return pluginResponse({ status: 404, headers: { "content-type": "text/plain" }, body: { kind: "text", value: "Skill not found" } });
				}

				const nowIso = new Date().toISOString();
				const leadId = `${verified.slug}:${verified.email}`;
				const prevLead = await ctx.kv.get<SandboxLeadLogRecord>(`${KV_LEAD_PREFIX}${leadId}`);
				await ctx.kv.set(`${KV_LEAD_PREFIX}${leadId}`, {
					id: leadId,
					email: verified.email,
					skillSlug: verified.slug,
					status: "verified",
					verifyReason: prevLead?.verifyReason || "verified_token",
					createdAt: prevLead?.createdAt || nowIso,
					verifiedAt: prevLead?.verifiedAt || nowIso,
				});

				const emailHash = (await computeSha256Hex(verified.email)).slice(0, 24);
				const uniqueKey = `${KV_UNIQUE_PREFIX}${verified.slug}:${emailHash}`;
				const seen = await ctx.kv.get<string>(uniqueKey);
				if (!seen) {
					await ctx.kv.set(uniqueKey, nowIso);
					skill.unlockCount = Number(skill.unlockCount || 0) + 1;
					skill.updatedAt = nowIso;
					await ctx.kv.set(`${KV_SKILL_PREFIX}${verified.slug}`, skill);
				}

				const cfg = await getConfig(ctx);
				const offerHtml = cfg.recommendedUrl
					? `<div id="ob" style="display:none;margin-top:16px;padding:16px;border-radius:12px;border:2px solid #059669;background:#ecfdf5"><strong style="color:#065f46">Copied! Next Step:</strong> <a href="${escapeHtml(cfg.recommendedUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-left:8px;padding:8px 14px;border-radius:8px;background:#059669;color:#fff;font-weight:700;text-decoration:none">${escapeHtml(cfg.recommendedLabel)}</a></div>`
					: "";
				const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${escapeHtml(skill.title)}</title></head><body style="font-family:system-ui,sans-serif;max-width:800px;margin:28px auto;padding:0 16px;color:#0f172a"><h1>${escapeHtml(skill.title)}</h1><p style="color:#475569">SHA-256: <code>${escapeHtml(skill.sha256Hash.slice(0, 12))}</code> · Unlocks: ${skill.unlockCount}</p><button id="cb" style="padding:9px 16px;border:none;border-radius:8px;background:#0284c7;color:#fff;font-weight:700;cursor:pointer">Copy SKILL.md</button><pre id="sr" style="margin-top:14px;padding:16px;border-radius:10px;background:#0f172a;color:#e2e8f0;white-space:pre-wrap;overflow:auto">${escapeHtml(skill.skillMdContent)}</pre>${offerHtml}<p style="margin-top:20px;font-size:12px;color:#64748b">Static text snapshot only; verify outputs in your own environment.</p><script>document.getElementById("cb").onclick=function(){var t=document.getElementById("sr").textContent||"";if(navigator.clipboard)navigator.clipboard.writeText(t);this.textContent="Copied!";var o=document.getElementById("ob");if(o)o.style.display="block";};</script></body></html>`;
				return pluginResponse({
					status: 200,
					headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
					body: { kind: "text", value: html },
				});
			},
		}),
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async () =>
				pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8", "x-content-type-options": "nosniff" },
					body: { kind: "text", value: EMBED_SCRIPT_JS },
				}),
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
				const dict = SKILLS_HUB_LITE_MESSAGES[locale] || SKILLS_HUB_LITE_MESSAGES.en;
				const t = (key: SkillsHubLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || SKILLS_HUB_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "block_action" && interaction.action_id === "load_threads_preset") {
					const content = "# Threads Hook Generator\n## Goal\nDraft 5-post Threads sequences.\n## Inputs\n- Topic & audience pain\n- CTA URL\n## Steps\n1. Write 3 short openers.\n2. Add concrete proof.\n3. Put CTA in reply #1.";
					const hash = await computeSha256Hex(content);
					const rec: SandboxSkillRecord = {
						slug: "threads-hook-skill",
						title: "Threads Viral Hook Generator Skill",
						category: "Threads",
						platform: "claude",
						demoVideoUrl: "",
						skillMdContent: content,
						lineCount: sliceSkillPreview(content, 6).totalLines,
						sha256Hash: hash,
						unlockCount: 0,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_SKILL_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title, slug: rec.slug }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "load_seo_preset") {
					const content = "# GEO AI Search Audit\n## Goal\nVerify llms.txt & JSON-LD.\n## Checklist\n1. Check /llms.txt 200.\n2. Verify VideoObject JSON-LD.\n3. Audit robots.txt bots.\n4. List citation fixes.";
					const hash = await computeSha256Hex(content);
					const rec: SandboxSkillRecord = {
						slug: "geo-seo-audit-skill",
						title: "GEO AI Search Audit Skill",
						category: "SEO",
						platform: "muse",
						demoVideoUrl: "",
						skillMdContent: content,
						lineCount: sliceSkillPreview(content, 6).totalLines,
						sha256Hash: hash,
						unlockCount: 0,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_SKILL_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title, slug: rec.slug }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_skill") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim().slice(0, 160);
					const slug = sanitizeSlug(vals.slug || title);
					const content = String(vals.skillMdContent || "").trim();
					if (!title || slug.length < 2 || content.length < 10) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const prev = await ctx.kv.get<SandboxSkillRecord>(`${KV_SKILL_PREFIX}${slug}`);
					const hash = await computeSha256Hex(content);
					const preview = sliceSkillPreview(content, 6);
					const rec: SandboxSkillRecord = {
						slug,
						title,
						category: String(vals.category || "Workflow").trim().slice(0, 64) || "Workflow",
						platform: normalizePlatform(vals.platform),
						demoVideoUrl: isSafeHttpUrl(vals.demoVideoUrl),
						skillMdContent: content,
						lineCount: preview.totalLines,
						sha256Hash: hash,
						unlockCount: Number(prev?.unlockCount || 0),
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_SKILL_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, {
						message: t("toast.saved", { title: rec.title, lines: rec.lineCount, hash: rec.sha256Hash.slice(0, 12) }),
						type: "success",
					});
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_skill") {
					const slug = sanitizeSlug(interaction.value);
					if (slug) {
						await ctx.kv.delete(`${KV_SKILL_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-skills": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const items = await listSkills(ctx);
				return { items: items.map((s) => ({ ...s, sha256Short: s.sha256Hash.slice(0, 12) })) };
			},
		}),
		"mcp-upsert-skill": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertSkillSchema.parse(routeCtx.input || {});
				const slug = sanitizeSlug(parsed.slug);
				const prev = await ctx.kv.get<SandboxSkillRecord>(`${KV_SKILL_PREFIX}${slug}`);
				const hash = await computeSha256Hex(parsed.skillMdContent);
				const rec: SandboxSkillRecord = {
					slug,
					title: parsed.title,
					category: parsed.category,
					platform: parsed.platform,
					demoVideoUrl: isSafeHttpUrl(parsed.demoVideoUrl),
					skillMdContent: parsed.skillMdContent,
					lineCount: sliceSkillPreview(parsed.skillMdContent, 6).totalLines,
					sha256Hash: hash,
					unlockCount: Number(prev?.unlockCount || 0),
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_SKILL_PREFIX}${slug}`, rec);
				return { ok: true, skill: rec };
			},
		}),
		"mcp-delete-skill": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				const clean = sanitizeSlug(slug);
				if (clean) await ctx.kv.delete(`${KV_SKILL_PREFIX}${clean}`);
				return { ok: true, deletedSlug: clean };
			},
		}),
		"mcp-list-leads": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ items: await listLeads(ctx) }),
		}),
		"mcp-get-stats": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const [skills, leads, blocked] = await Promise.all([
					listSkills(ctx),
					listLeads(ctx),
					ctx.kv.get<number>(KV_BLOCKED_COUNT).catch(() => 0),
				]);
				return {
					publishedSkills: skills.length,
					totalUniqueUnlocks: skills.reduce((sum, s) => sum + Number(s.unlockCount || 0), 0),
					verifiedLeads: leads.filter((l) => l.status === "verified").length,
					blockedCount: Number(blocked || 0),
				};
			},
		}),
	},
	mcp: {
		tools: {
			list_skills: {
				description: "List all stored AI skills with line counts, SHA-256 snapshot hashes, and unique unlock totals.",
				route: "mcp-list-skills",
				input: EmptySchema,
			},
			upsert_skill: {
				description: "Create or update an AI skill markdown item and auto-compute line count and SHA-256 hash.",
				route: "mcp-upsert-skill",
				input: UpsertSkillSchema,
			},
			delete_skill: {
				description: "Delete a skill from isolated plugin KV by slug.",
				route: "mcp-delete-skill",
				input: SlugSchema,
				destructive: true,
			},
			list_leads: {
				description: "List Emailit Verify blocked attempts and verified skill unlock leads.",
				route: "mcp-list-leads",
				input: EmptySchema,
			},
			get_stats: {
				description: "Return total published skills, unique verified unlocks, verified leads, and Emailit Verify blocks.",
				route: "mcp-get-stats",
				input: EmptySchema,
			},
		},
	},
};

export default plugin;
