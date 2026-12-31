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
import { CONTRACTS_LITE_MESSAGES, type ContractsLiteMsgKey } from "./i18n-messages.js";

const KV_C = "contract:";
const KV_R = "respond:";
const KV_HMAC = "hmac_secret";
const KV_SEQ = "stats:seq";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BAD_DOMAINS = new Set([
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

export interface BuiltinTemplateSpec {
	slug: "consulting" | "software" | "marketing" | "nda" | "quote";
	name: string;
	category: string;
	bodyLines: string[];
}

export const BUILTIN_LITE_TEMPLATES: BuiltinTemplateSpec[] = [
	{
		slug: "consulting",
		name: "Consulting Retainer Agreement",
		category: "Consulting",
		bodyLines: [
			"Agreement between {{party_a_company}} ({{party_a_signer}}, Party A) and {{party_b_name}} ({{party_b_email}}, Party B), dated {{effective_date}}.",
			"1. Scope: Strategic advisory & workflow deliverables for {{contract_title}}. Fee: {{amount}}.",
			"2. Notice: Operational reference template only; consult qualified counsel for legal review.",
		],
	},
	{
		slug: "software",
		name: "Software & AI Development Agreement",
		category: "Software",
		bodyLines: [
			"Development contract by {{party_a_company}} ({{party_a_signer}}) for {{party_b_name}} ({{party_b_email}}) on {{effective_date}}.",
			"1. Deliverables for {{contract_title}} totaling {{amount}}; IP transfers upon full settlement.",
		],
	},
	{
		slug: "marketing",
		name: "Marketing & Ads Retainer",
		category: "Marketing",
		bodyLines: [
			"Marketing retainer by {{party_a_company}} ({{party_a_signer}}) for {{party_b_name}} ({{party_b_email}}), effective {{effective_date}}.",
			"1. Scope: Campaign management for {{contract_title}}. Fee: {{amount}} (excluding direct ad spend).",
		],
	},
	{
		slug: "nda",
		name: "Mutual Non-Disclosure Agreement",
		category: "NDA",
		bodyLines: [
			"Mutual NDA between {{party_a_company}} ({{party_a_signer}}) and {{party_b_name}} ({{party_b_email}}), effective {{effective_date}}.",
			"1. Confidential materials for {{contract_title}} remain protected for two (2) years.",
		],
	},
	{
		slug: "quote",
		name: "Commercial Quote & Terms",
		category: "Quote",
		bodyLines: [
			"Proposal {{contract_title}} prepared by {{party_a_company}} ({{party_a_signer}}) for {{party_b_name}} ({{party_b_email}}) on {{effective_date}}.",
			"1. Total Proposal Value: {{amount}}. Signing confirms selected deliverables.",
		],
	},
];

export interface SandboxContractRecord {
	contractNo: string;
	title: string;
	templateSlug: string;
	partyACompany: string;
	partyASigner: string;
	partyBName: string;
	partyBEmail: string;
	amount: string;
	effectiveDate: string;
	renderedBody: string;
	status: "sent" | "changes_requested" | "signed" | "declined";
	signedByName: string;
	signedIp: string;
	signedUserAgent: string;
	signedAt: string;
	certificateSha256: string;
	createdAt: string;
	updatedAt: string;
}

export interface SandboxRespondRecord {
	id: string;
	contractNo: string;
	kind: "question" | "change_request" | "decline";
	message: string;
	clientIp: string;
	createdAt: string;
}

export function sanitizeSlug(raw: unknown): string {
	return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
}

export function normalizeTemplateSlug(raw: unknown): BuiltinTemplateSpec["slug"] {
	const v = String(raw || "consulting").trim().toLowerCase();
	return v === "software" || v === "marketing" || v === "nda" || v === "quote" ? v : "consulting";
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

const normEmail = (raw: unknown) => String(raw || "").trim().toLowerCase();

export function isAllowedEmailSyntax(email: string): { ok: boolean; reason: string } {
	const clean = normEmail(email);
	if (!EMAIL_RE.test(clean)) return { ok: false, reason: "invalid_syntax" };
	const domain = clean.split("@")[1] || "";
	if (!domain || BAD_DOMAINS.has(domain)) return { ok: false, reason: "disposable_domain" };
	return { ok: true, reason: "valid" };
}

const esc = (raw: string) =>
	String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function renderContractBodyText(
	templateSlug: string,
	v: { contractTitle: string; partyACompany: string; partyASigner: string; partyBName: string; partyBEmail: string; amount: string; effectiveDate: string },
): string {
	const tpl = BUILTIN_LITE_TEMPLATES.find((t) => t.slug === normalizeTemplateSlug(templateSlug)) || BUILTIN_LITE_TEMPLATES[0];
	return tpl.bodyLines
		.map((line) =>
			line
				.replace(/\{\{contract_title\}\}/g, v.contractTitle)
				.replace(/\{\{party_a_company\}\}/g, v.partyACompany)
				.replace(/\{\{party_a_signer\}\}/g, v.partyASigner)
				.replace(/\{\{party_b_name\}\}/g, v.partyBName)
				.replace(/\{\{party_b_email\}\}/g, v.partyBEmail)
				.replace(/\{\{amount\}\}/g, v.amount)
				.replace(/\{\{effective_date\}\}/g, v.effectiveDate),
		)
		.join("\n\n");
}

export async function computeSha256Hex(text: string): Promise<string> {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text || "")));
	return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function ensureHmacSecret(ctx: PluginContext): Promise<string> {
	const ex = await ctx.kv.get<string>(KV_HMAC);
	if (typeof ex === "string" && ex.length >= 24) return ex;
	const bytes = new Uint8Array(24);
	crypto.getRandomValues(bytes);
	const sec = `ctl_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
	await ctx.kv.set(KV_HMAC, sec);
	return sec;
}

const b64u = (str: string) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

async function hmacHex(secret: string, payload: string): Promise<string> {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
	return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signContractToken(secret: string, contractNo: string, email: string): Promise<string> {
	const payload = b64u(JSON.stringify({ c: contractNo, e: normEmail(email) }));
	return `${payload}.${await hmacHex(secret, payload)}`;
}

export async function verifyContractToken(secret: string, token: string): Promise<{ contractNo: string; email: string } | null> {
	const [payload, hex] = String(token || "").trim().split(".");
	if (!payload || !hex || hex.length !== 64) return null;
	const exp = await hmacHex(secret, payload);
	let diff = 0;
	for (let i = 0; i < exp.length; i++) diff |= exp.charCodeAt(i) ^ hex.charCodeAt(i);
	if (diff !== 0) return null;
	try {
		const d = JSON.parse(unb64u(payload)) as { c?: string; e?: string };
		return d.c && d.e ? { contractNo: String(d.c).trim(), email: normEmail(d.e) } : null;
	} catch {
		return null;
	}
}

function readHdr(routeCtx: SandboxedRouteContext, name: string): string {
	const h = routeCtx?.request?.headers as unknown as { get?: (k: string) => string | null } | Record<string, string | undefined> | undefined;
	if (!h) return "";
	if (typeof (h as { get?: (k: string) => string | null }).get === "function") {
		return String((h as { get: (k: string) => string | null }).get(name) || "");
	}
	const rec = h as Record<string, string | undefined>;
	return String(rec[name] || rec[name.toLowerCase()] || "");
}

const jsonRes = (status: number, bodyObj: unknown) =>
	pluginResponse({ status, headers: { "content-type": "application/json; charset=utf-8" }, body: { kind: "text", value: JSON.stringify(bodyObj) } });

const htmlRes = (status: number, html: string) =>
	pluginResponse({ status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" }, body: { kind: "text", value: html } });

async function resolveContractFromToken(ctx: PluginContext, token: string) {
	const secret = await ensureHmacSecret(ctx);
	const v = await verifyContractToken(secret, token);
	if (!v) return { err: "Invalid token", status: 400 as const, contract: null };
	const contract = await ctx.kv.get<SandboxContractRecord>(`${KV_C}${v.contractNo}`);
	if (!contract) return { err: "Contract not found", status: 404 as const, contract: null };
	return { err: "", status: 200 as const, contract };
}

function tokenFromReq(routeCtx: SandboxedRouteContext): string {
	try {
		return String(new URL(routeCtx.request.url).searchParams.get("token") || "").trim();
	} catch {
		return "";
	}
}

async function getConfig(ctx: PluginContext) {
	const [emailitApiKey, fromEmail, fromName, partyACompany, partyASigner, siteOrigin] = await Promise.all([
		ctx.settings.get<string>("emailitApiKey").catch(() => ""),
		ctx.settings.get<string>("fromEmail").catch(() => ""),
		ctx.settings.get<string>("fromName").catch(() => "Contract Lite"),
		ctx.settings.get<string>("partyACompany").catch(() => "Demo Consulting Co."),
		ctx.settings.get<string>("partyASigner").catch(() => "Alex Chen"),
		ctx.settings.get<string>("siteOrigin").catch(() => ""),
	]);
	return {
		emailitApiKey: String(emailitApiKey || "").trim(),
		fromEmail: String(fromEmail || "").trim(),
		fromName: String(fromName || "Contract Lite").trim() || "Contract Lite",
		partyACompany: String(partyACompany || "Demo Consulting Co.").trim() || "Demo Consulting Co.",
		partyASigner: String(partyASigner || "Alex Chen").trim() || "Alex Chen",
		siteOrigin: isSafeHttpUrl(siteOrigin) ? String(siteOrigin).replace(/\/+$/, "") : "https://your-site.com",
	};
}

async function listKv<T>(ctx: PluginContext, prefix: string): Promise<T[]> {
	const rows = await ctx.kv.list(prefix);
	return rows.map((r) => r.value as T).filter(Boolean);
}

async function listContracts(ctx: PluginContext) {
	return (await listKv<SandboxContractRecord>(ctx, KV_C)).filter((x) => x.contractNo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
}

async function listResponds(ctx: PluginContext) {
	return (await listKv<SandboxRespondRecord>(ctx, KV_R)).filter((x) => x.message).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
}

async function createContractInternal(
	ctx: PluginContext,
	p: { title: string; templateSlug: string; partyBName: string; partyBEmail: string; amount: string },
) {
	const cfg = await getConfig(ctx);
	const seq = Number((await ctx.kv.get<number>(KV_SEQ)) || 0) + 1;
	await ctx.kv.set(KV_SEQ, seq);
	const contractNo = `CT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(seq).padStart(4, "0")}`;
	const effectiveDate = new Date().toISOString().slice(0, 10);
	const title = String(p.title || "").trim().slice(0, 160);
	const partyBName = String(p.partyBName || "").trim().slice(0, 120);
	const partyBEmail = normEmail(p.partyBEmail);
	const amount = String(p.amount || "NT$ 50,000").trim().slice(0, 60) || "NT$ 50,000";
	const templateSlug = normalizeTemplateSlug(p.templateSlug);
	const now = new Date().toISOString();
	const rec: SandboxContractRecord = {
		contractNo,
		title,
		templateSlug,
		partyACompany: cfg.partyACompany,
		partyASigner: cfg.partyASigner,
		partyBName,
		partyBEmail,
		amount,
		effectiveDate,
		renderedBody: renderContractBodyText(templateSlug, {
			contractTitle: title,
			partyACompany: cfg.partyACompany,
			partyASigner: cfg.partyASigner,
			partyBName,
			partyBEmail,
			amount,
			effectiveDate,
		}),
		status: "sent",
		signedByName: "",
		signedIp: "",
		signedUserAgent: "",
		signedAt: "",
		certificateSha256: "",
		createdAt: now,
		updatedAt: now,
	};
	await ctx.kv.set(`${KV_C}${contractNo}`, rec);

	const tok = await signContractToken(await ensureHmacSecret(ctx), contractNo, partyBEmail);
	const portalPath = `/_emdash/api/plugins/contracts-lite/public-portal?token=${encodeURIComponent(tok)}`;
	const portalUrl = `${cfg.siteOrigin}${portalPath}`;
	let emailSent = false;
	if (cfg.emailitApiKey && cfg.fromEmail) {
		const res = await fetch("https://api.emailit.com/v1/emails", {
			method: "POST",
			headers: { authorization: `Bearer ${cfg.emailitApiKey}`, "content-type": "application/json" },
			body: JSON.stringify({
				from: `${cfg.fromName} <${cfg.fromEmail}>`,
				to: partyBEmail,
				subject: `Contract Ready: ${title} (${contractNo})`,
				html: `<p>Hi ${esc(partyBName)}, ${esc(cfg.partyACompany)} sent <strong>${esc(title)}</strong>.</p><p><a href="${esc(portalUrl)}">Review &amp; Sign Contract</a></p>`,
			}),
		}).catch(() => null);
		emailSent = Boolean(res?.ok);
	}
	return { contract: rec, portalPath, portalUrl, emailSent };
}

const EMBED_JS = `(function(){if(window.__fbCtLite)return;window.__fbCtLite=1;var A="/_emdash/api/plugins/contracts-lite";function el(t,c,x){var n=document.createElement(t);if(c)n.style.cssText=c;if(x!=null)n.textContent=String(x);return n;}function boot(){var hs=document.querySelectorAll("[data-emdash-contract]");if(!hs.length)return;fetch(A+"/public-catalog").then(function(r){return r.json();}).then(function(d){hs.forEach(function(h){h.textContent="";var w=el("div","font-family:system-ui,sans-serif;max-width:860px;margin:16px auto;display:grid;gap:12px;");var items=(d&&d.items)||[];if(!items.length){w.appendChild(el("div","padding:16px;border:1px dashed #cbd5e1;border-radius:10px;text-align:center;color:#475569;","No contracts yet."));h.appendChild(w);return;}items.forEach(function(it){var c=el("div","border:1px solid #e2e8f0;border-radius:12px;padding:16px;background:#fff;");c.appendChild(el("strong","font-size:16px;color:#0f172a;",it.title+" ("+it.contractNo+")"));c.appendChild(el("div","margin-top:6px;font-size:13px;color:#475569;",it.partyACompany+" · "+it.amount+" · "+String(it.status).toUpperCase()));w.appendChild(c);});h.appendChild(w);});}).catch(function(){});}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();})();`;

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "info" | "error" },
): Promise<BlockResponse> {
	const [locale, guideState, contracts, responds, cfg] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listContracts(ctx),
		listResponds(ctx),
		getConfig(ctx),
	]);
	const dict = CONTRACTS_LITE_MESSAGES[locale] || CONTRACTS_LITE_MESSAGES.en;
	const t = (k: ContractsLiteMsgKey, vars?: Record<string, string | number>) => formatUiTemplate(dict[k] || CONTRACTS_LITE_MESSAGES.en[k], vars);
	const signed = contracts.filter((c) => c.status === "signed").length;

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-contracts-lite",
		checklist: [
			{ done: Boolean(cfg.partyACompany), label: "Party A", detail: cfg.partyACompany },
			{ done: contracts.length > 0, label: t("kpi.cnt"), detail: `${contracts.length}` },
			{ done: signed > 0, label: t("kpi.sig"), detail: `${signed}` },
		],
		steps: [
			{ title: t("g.1"), description: t("g.1") },
			{ title: t("g.2"), description: t("g.2") },
			{ title: t("g.3"), description: t("g.3") },
		],
		faq: [{ q: t("q.1"), a: t("a.1") }, { q: t("q.2"), a: t("a.2") }],
		labels: getDefaultGuideKitLabels(locale),
	});

	const cCols: TableColumn[] = [
		{ key: "no", label: t("c.no"), format: "badge" },
		{ key: "ti", label: t("c.ti") },
		{ key: "pb", label: t("c.pb") },
		{ key: "st", label: t("c.st"), format: "badge" },
		{ key: "ha", label: t("c.ha") },
		{ key: "del", label: t("del"), format: "element" },
	];
	const pageBlocks: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), { accessory: buildLocaleSwitcherMenu(locale, "🌐") }),
		blocks.stats([
			{ label: t("kpi.tpl"), value: BUILTIN_LITE_TEMPLATES.length },
			{ label: t("kpi.cnt"), value: contracts.length },
			{ label: t("kpi.sig"), value: signed },
			{ label: t("kpi.rsp"), value: responds.length },
		]),
		...guideBlocks,
		blocks.header(t("emb.h")),
		blocks.context(t("emb.t")),
		blocks.code({ code: `<div data-emdash-contract="default"></div>\n<script defer src="${cfg.siteOrigin}/_emdash/api/plugins/contracts-lite/embed-js"></script>` }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_consulting_preset", t("pre.c"), { style: "primary" }),
			elements.button("load_nda_preset", t("pre.n")),
		]),
		blocks.header(t("f.h")),
		blocks.form({
			blockId: "contract_form",
			submit: { label: t("f.sb"), actionId: "create_contract" },
			fields: [
				elements.textInput("title", t("f.ti"), { placeholder: "Q1 AI Advisory Retainer" }),
				elements.textInput("templateSlug", t("f.tp"), { placeholder: "consulting" }),
				elements.textInput("partyBName", t("f.bn"), { placeholder: "Claire Lin" }),
				elements.textInput("partyBEmail", t("f.be"), { placeholder: "client@company.com" }),
				elements.textInput("amount", t("f.am"), { placeholder: "NT$ 60,000" }),
			],
		}),
		blocks.divider(),
		blocks.header(t("c.h")),
		blocks.table({
			blockId: "contracts_table",
			columns: cCols,
			rows: contracts.map((c) => ({
				id: c.contractNo,
				no: c.contractNo,
				ti: c.title,
				pb: `${c.partyBName} (${c.partyBEmail})`,
				st: c.status,
				ha: c.certificateSha256 ? c.certificateSha256.slice(0, 12) : "—",
				del: elements.button("delete_contract", t("del"), { style: "danger", value: c.contractNo }),
			})),
			pageActionId: "contracts_page",
			emptyText: t("c.em"),
		}),
		blocks.divider(),
		blocks.header(t("t.h")),
		blocks.table({
			blockId: "templates_table",
			columns: [{ key: "sl", label: t("t.sl"), format: "badge" }, { key: "nm", label: t("t.nm") }, { key: "ca", label: t("t.ca"), format: "badge" }],
			rows: BUILTIN_LITE_TEMPLATES.map((x) => ({ id: x.slug, sl: x.slug, nm: x.name, ca: x.category })),
			pageActionId: "templates_page",
			emptyText: "—",
		}),
		blocks.divider(),
		blocks.header(t("r.h")),
		blocks.table({
			blockId: "responds_table",
			columns: [{ key: "no", label: t("r.no"), format: "badge" }, { key: "ty", label: t("r.ty"), format: "badge" }, { key: "ms", label: t("r.ms") }],
			rows: responds.map((r) => ({ id: r.id, no: r.contractNo, ty: r.kind, ms: r.message })),
			pageActionId: "responds_page",
			emptyText: t("r.em"),
		}),
	];
	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const CreateSchema = z.object({
	title: z.string().min(2).max(160),
	templateSlug: z.enum(["consulting", "software", "marketing", "nda", "quote"]).default("consulting"),
	partyBName: z.string().min(1).max(120),
	partyBEmail: z.string().email().max(180),
	amount: z.string().max(60).optional().default("NT$ 50,000"),
});
const NoSchema = z.object({ contractNo: z.string().min(3).max(64) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-catalog": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			handler: async (_rc, ctx) => ({
				ok: true,
				items: (await listContracts(ctx)).slice(0, 12).map((c) => ({
					contractNo: c.contractNo,
					title: c.title,
					partyACompany: c.partyACompany,
					amount: c.amount,
					status: c.status,
				})),
			}),
		}),
		"public-portal": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async (rc, ctx) => {
				const tok = tokenFromReq(rc);
				const resolved = await resolveContractFromToken(ctx, tok);
				if (!resolved.contract) return htmlRes(resolved.status, `<!doctype html><html><body style="font-family:system-ui;padding:40px;text-align:center"><h2>${esc(resolved.err)}</h2></body></html>`);
				const c = resolved.contract;
				const body = c.renderedBody.split("\n\n").map((p) => `<p style="margin:0 0 10px;line-height:1.65">${esc(p)}</p>`).join("");
				const cert = `/_emdash/api/plugins/contracts-lite/public-certificate?token=${encodeURIComponent(tok)}`;
				const doneBanner = c.status === "signed" ? `<div style="padding:12px;border-radius:8px;background:#ecfdf5;color:#065f46;font-weight:700;margin-bottom:14px">Signed (${esc(c.certificateSha256.slice(0, 12))}) — <a href="${esc(cert)}">Certificate</a></div>` : "";
				const forms = c.status === "signed" ? "" : `<form id="sf" style="display:grid;gap:10px;margin-top:16px;padding:16px;border:1px solid #cbd5e1;border-radius:10px"><label style="font-size:13px"><input type="checkbox" id="co" required/> I agree to execute electronically with IP &amp; SHA-256 record.</label><input id="sg" required value="${esc(c.partyBName)}" style="padding:9px;border:1px solid #cbd5e1;border-radius:6px"/><button type="submit" style="padding:10px;border:0;border-radius:6px;background:#2563eb;color:#fff;font-weight:700">Accept &amp; Sign</button><div id="sm"></div></form><form id="rf" style="display:grid;gap:8px;margin-top:12px;padding:12px;border:1px dashed #cbd5e1;border-radius:10px"><select id="rk" style="padding:8px"><option value="question">Question</option><option value="change_request">Change Request</option><option value="decline">Decline</option></select><textarea id="rm" rows="2" placeholder="Question or revision..." style="padding:8px"></textarea><button type="submit" style="padding:8px">Send Response</button><div id="ro"></div></form>`;
				return htmlRes(200, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.title)}</title></head><body style="font-family:system-ui;max-width:740px;margin:20px auto;padding:0 14px;color:#0f172a">${doneBanner}<h1>${esc(c.title)}</h1><p style="color:#475569;font-size:14px">${esc(c.contractNo)} · ${esc(c.partyACompany)} (${esc(c.partyASigner)}) · ${esc(c.amount)}</p><article style="padding:16px;border:1px solid #e2e8f0;border-radius:10px">${body}</article>${forms}<script>(function(){var t=${JSON.stringify(tok)},sf=document.getElementById("sf"),rf=document.getElementById("rf");if(sf)sf.onsubmit=function(e){e.preventDefault();fetch("/_emdash/api/plugins/contracts-lite/public-sign",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:t,consent:document.getElementById("co").checked,signedByName:document.getElementById("sg").value})}).then(function(r){return r.json()}).then(function(d){if(d.ok)location.reload();else document.getElementById("sm").textContent=d.message||"Error";});};if(rf)rf.onsubmit=function(e){e.preventDefault();fetch("/_emdash/api/plugins/contracts-lite/public-respond",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:t,kind:document.getElementById("rk").value,message:document.getElementById("rm").value})}).then(function(r){return r.json()}).then(function(d){document.getElementById("ro").textContent=d.message||"Sent";});};})();</script></body></html>`);
			},
		}),
		"public-respond": pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const b = (rc.input || {}) as Record<string, unknown>;
				const res = await resolveContractFromToken(ctx, String(b.token || ""));
				if (!res.contract) return jsonRes(res.status, { ok: false, message: res.err });
				const c = res.contract;
				const msg = String(b.message || "").trim().slice(0, 1000);
				if (msg.length < 2) return jsonRes(400, { ok: false, message: "Message required." });
				const rawKind = String(b.kind || "question");
				const kind: SandboxRespondRecord["kind"] = rawKind === "change_request" ? "change_request" : rawKind === "decline" ? "decline" : "question";
				const now = new Date().toISOString();
				const id = `${c.contractNo}_${Date.now().toString(36)}`;
				await ctx.kv.set(`${KV_R}${id}`, { id, contractNo: c.contractNo, kind, message: msg, clientIp: readHdr(rc, "cf-connecting-ip") || "127.0.0.1", createdAt: now });
				if (c.status !== "signed" && kind !== "question") {
					c.status = kind === "decline" ? "declined" : "changes_requested";
					c.updatedAt = now;
					await ctx.kv.set(`${KV_C}${c.contractNo}`, c);
				}
				return { ok: true, kind, status: c.status, message: "Recorded." };
			},
		}),
		"public-sign": pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const b = (rc.input || {}) as Record<string, unknown>;
				const tok = String(b.token || "");
				const res = await resolveContractFromToken(ctx, tok);
				if (!res.contract) return jsonRes(res.status, { ok: false, message: res.err });
				const c = res.contract;
				if (b.consent !== true) return jsonRes(400, { ok: false, message: "Consent required." });
				const signedByName = String(b.signedByName || "").trim().slice(0, 120);
				if (signedByName.length < 2) return jsonRes(400, { ok: false, message: "Signer name required." });
				if (c.status === "signed") return { ok: true, alreadySigned: true, certificateSha256: c.certificateSha256 };
				const now = new Date().toISOString();
				const ip = readHdr(rc, "cf-connecting-ip") || readHdr(rc, "x-forwarded-for").split(",")[0]?.trim() || "127.0.0.1";
				const certHash = await computeSha256Hex(JSON.stringify({ contractNo: c.contractNo, renderedBody: c.renderedBody, signedByName, ip, now }));
				c.status = "signed";
				c.signedByName = signedByName;
				c.signedIp = ip;
				c.signedUserAgent = readHdr(rc, "user-agent").slice(0, 160);
				c.signedAt = now;
				c.certificateSha256 = certHash;
				c.updatedAt = now;
				await ctx.kv.set(`${KV_C}${c.contractNo}`, c);
				return { ok: true, contractNo: c.contractNo, signedAt: now, certificateSha256: certHash, certificateUrl: `/_emdash/api/plugins/contracts-lite/public-certificate?token=${encodeURIComponent(tok)}` };
			},
		}),
		"public-certificate": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async (rc, ctx) => {
				const res = await resolveContractFromToken(ctx, tokenFromReq(rc));
				if (!res.contract || res.contract.status !== "signed") return htmlRes(404, "Not available");
				const c = res.contract;
				return htmlRes(200, `<!doctype html><html><head><meta charset="utf-8"><title>${esc(c.contractNo)}</title></head><body style="font-family:system-ui;max-width:720px;margin:24px auto;padding:20px;border:2px solid #059669;border-radius:12px"><h1>E-Signature Certificate</h1><p>${esc(c.title)} (${esc(c.contractNo)}) · Signed by ${esc(c.signedByName)} at ${esc(c.signedAt)} · IP ${esc(c.signedIp)}</p><p><strong>SHA-256:</strong> <code>${esc(c.certificateSha256)}</code></p><hr/><pre style="white-space:pre-wrap;font-family:inherit">${esc(c.renderedBody)}</pre><button onclick="window.print()">Print PDF</button></body></html>`);
			},
		}),
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async () => pluginResponse({ status: 200, headers: { "content-type": "application/javascript; charset=utf-8", "x-content-type-options": "nosniff" }, body: { kind: "text", value: EMBED_JS } }),
		}),
		admin: pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const interaction = (rc.input || {}) as BlockInteraction;
				if ((await handleGuideKitAction(interaction, ctx, 3)).handled) return renderAdmin(rc, ctx);
				const locale = await resolveSandboxUiLocale(rc, ctx);
				const dict = CONTRACTS_LITE_MESSAGES[locale] || CONTRACTS_LITE_MESSAGES.en;
				const t = (k: ContractsLiteMsgKey, vars?: Record<string, string | number>) => formatUiTemplate(dict[k] || CONTRACTS_LITE_MESSAGES.en[k], vars);

				if (interaction.type === "block_action" && (interaction.action_id === "load_consulting_preset" || interaction.action_id === "load_nda_preset")) {
					const isNda = interaction.action_id === "load_nda_preset";
					const out = await createContractInternal(ctx, {
						title: isNda ? "Mutual NDA — AI Workflow" : "Q1 AI Advisory Retainer",
						templateSlug: isNda ? "nda" : "consulting",
						partyBName: isNda ? "Marcus Wu" : "Claire Lin",
						partyBEmail: isNda ? "marcus@example.com" : "claire@example.com",
						amount: isNda ? "Mutual NDA" : "NT$ 90,000",
					});
					return renderAdmin(rc, ctx, { message: t("ok.p", { no: out.contract.contractNo, title: out.contract.title, url: out.portalPath }), type: "success" });
				}
				if (interaction.type === "form_submit" && interaction.action_id === "create_contract") {
					const v = (interaction.values || {}) as Record<string, unknown>;
					const title = String(v.title || "").trim();
					const partyBName = String(v.partyBName || "").trim();
					const partyBEmail = normEmail(v.partyBEmail);
					if (title.length < 2 || !partyBName || !isAllowedEmailSyntax(partyBEmail).ok) {
						return renderAdmin(rc, ctx, { message: t("err"), type: "error" });
					}
					const out = await createContractInternal(ctx, { title, templateSlug: String(v.templateSlug || "consulting"), partyBName, partyBEmail, amount: String(v.amount || "NT$ 50,000") });
					return renderAdmin(rc, ctx, { message: t("ok.c", { email: partyBEmail, no: out.contract.contractNo, url: out.portalPath }), type: "success" });
				}
				if (interaction.type === "block_action" && interaction.action_id === "delete_contract") {
					const no = String(interaction.value || "").trim();
					if (no) {
						await ctx.kv.delete(`${KV_C}${no}`);
						return renderAdmin(rc, ctx, { message: t("ok.d", { no }), type: "info" });
					}
				}
				return renderAdmin(rc, ctx);
			},
		}),
		"mcp-list-templates": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async () => ({ items: BUILTIN_LITE_TEMPLATES }),
		}),
		"mcp-list-contracts": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_rc, ctx) => ({ items: (await listContracts(ctx)).map((c) => ({ contractNo: c.contractNo, title: c.title, status: c.status, certificateSha256: c.certificateSha256 })) }),
		}),
		"mcp-create-contract": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const parsed = CreateSchema.parse(rc.input || {});
				const chk = isAllowedEmailSyntax(parsed.partyBEmail);
				if (!chk.ok) return jsonRes(400, { ok: false, reason: chk.reason });
				const out = await createContractInternal(ctx, parsed);
				return { ok: true, contractNo: out.contract.contractNo, status: out.contract.status, portalPath: out.portalPath, portalUrl: out.portalUrl, emailSent: out.emailSent };
			},
		}),
		"mcp-get-certificate": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const { contractNo } = NoSchema.parse(rc.input || {});
				const c = await ctx.kv.get<SandboxContractRecord>(`${KV_C}${contractNo}`);
				if (!c) return jsonRes(404, { ok: false, error: "Contract not found" });
				const responds = (await listResponds(ctx)).filter((r) => r.contractNo === c.contractNo);
				return { ok: true, contractNo: c.contractNo, status: c.status, signedByName: c.signedByName, signedIp: c.signedIp, signedAt: c.signedAt, certificateSha256: c.certificateSha256, responds };
			},
		}),
		"mcp-delete-contract": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const { contractNo } = NoSchema.parse(rc.input || {});
				await ctx.kv.delete(`${KV_C}${contractNo}`);
				return { ok: true, deletedContractNo: contractNo };
			},
		}),
	},
	mcp: {
		tools: {
			list_templates: { description: "List the 5 built-in contract templates.", route: "mcp-list-templates", input: EmptySchema },
			list_contracts: { description: "List contracts with status and SHA-256 digests.", route: "mcp-list-contracts", input: EmptySchema },
			create_contract: { description: "Create a contract and issue an HMAC signing URL.", route: "mcp-create-contract", input: CreateSchema },
			get_contract_certificate: { description: "Get signature certificate & Respond notes.", route: "mcp-get-certificate", input: NoSchema },
			delete_contract: { description: "Delete a contract from KV by contractNo.", route: "mcp-delete-contract", input: NoSchema, destructive: true },
		},
	},
};

export default plugin;
