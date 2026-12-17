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
import { AFFILIATE_LITE_MESSAGES, type AffiliateLiteMsgKey } from "./i18n-messages.js";

const KV_PARTNER_PREFIX = "partner:";
const KV_LAST_TAX_KEY = "last_tax_calc";

export type TaxProfileType = "tw_individual" | "tw_company" | "non_resident";

export interface AffiliatePartnerRecord {
	code: string;
	name: string;
	commissionRatePct: number;
	targetPath: string;
	clicks: number;
	updatedAt: string;
}

export interface TaiwanTaxCalculation {
	profileType: TaxProfileType;
	grossTwd: number;
	incomeTaxTwd: number;
	nhiPremiumTwd: number;
	netPayoutTwd: number;
	requiresAnnualSlip: boolean;
	note: string;
}

export function sanitizeCode(raw: unknown): string {
	return String(raw || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 32);
}

function isSafeHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

function sanitizeTargetPath(raw: unknown): string {
	const s = String(raw || "/").trim();
	if (!s || !s.startsWith("/") || s.startsWith("//")) return "/";
	return s.slice(0, 120);
}

export function calculateTaiwanPayoutTax(input: {
	grossTwd: number;
	profileType?: TaxProfileType;
	unionExempt?: boolean;
}): TaiwanTaxCalculation {
	const grossTwd = Math.max(0, Math.round(Number(input.grossTwd) || 0));
	const profileType: TaxProfileType =
		input.profileType === "tw_company" || input.profileType === "non_resident"
			? input.profileType
			: "tw_individual";
	const unionExempt = Boolean(input.unionExempt);

	if (profileType === "tw_company") {
		return {
			profileType,
			grossTwd,
			incomeTaxTwd: 0,
			nhiPremiumTwd: 0,
			netPayoutTwd: grossTwd,
			requiresAnnualSlip: false,
			note: "Company 3-part invoice (0% withholding & 0% NHI)",
		};
	}

	if (profileType === "non_resident") {
		const incomeTaxTwd = Math.floor(grossTwd * 0.2);
		return {
			profileType,
			grossTwd,
			incomeTaxTwd,
			nhiPremiumTwd: 0,
			netPayoutTwd: Math.max(0, grossTwd - incomeTaxTwd),
			requiresAnnualSlip: grossTwd > 0,
			note: "Non-resident flat 20% withholding",
		};
	}

	// Taiwan Individual (9A): tax > 2,000 (i.e. gross > 20,000) => 10%; NHI >= 20,000 => 2.11% unless union exempt
	const rawTax = Math.floor(grossTwd * 0.1);
	const incomeTaxTwd = rawTax > 2000 ? rawTax : 0;
	const nhiPremiumTwd = grossTwd >= 20000 && !unionExempt ? Math.round(grossTwd * 0.0211) : 0;
	const note =
		grossTwd >= 20000 && unionExempt
			? "9A Individual (Union NHI Exempt)"
			: grossTwd > 20000
				? "9A Individual (10% Tax + 2.11% NHI)"
				: grossTwd >= 20000
					? "9A Individual (0% Tax + 2.11% NHI)"
					: "9A Individual (Below NT$ 20,000 withholding threshold)";

	return {
		profileType,
		grossTwd,
		incomeTaxTwd,
		nhiPremiumTwd,
		netPayoutTwd: Math.max(0, grossTwd - incomeTaxTwd - nhiPremiumTwd),
		requiresAnnualSlip: grossTwd > 1000,
		note,
	};
}

async function listPartners(ctx: PluginContext): Promise<AffiliatePartnerRecord[]> {
	const entries = await ctx.kv.list(KV_PARTNER_PREFIX);
	const out: AffiliatePartnerRecord[] = [];
	for (const e of entries) {
		const v = e.value as AffiliatePartnerRecord | null;
		if (v && typeof v.code === "string") out.push(v);
	}
	out.sort((a, b) => Number(b.clicks || 0) - Number(a.clicks || 0) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function getConfig(ctx: PluginContext): Promise<{ siteOrigin: string; defaultCommissionPct: number; cookieDays: number }> {
	const [rawOrigin, rawRate, rawDays] = await Promise.all([
		ctx.settings.get<string>("siteOrigin").catch(() => ""),
		ctx.settings.get<number>("defaultCommissionPct").catch(() => 20),
		ctx.settings.get<number>("cookieDays").catch(() => 30),
	]);
	const cleaned = String(rawOrigin || "").trim().replace(/\/+$/, "");
	return {
		siteOrigin: isSafeHttpUrl(cleaned) ? cleaned : "",
		defaultCommissionPct: Math.max(1, Math.min(90, Math.round(Number(rawRate) || 20))),
		cookieDays: Math.max(1, Math.min(365, Math.round(Number(rawDays) || 30))),
	};
}

function buildTrackingLink(origin: string, targetPath: string, code: string): string {
	const base = isSafeHttpUrl(origin) ? origin : "https://your-site.com";
	const p = sanitizeTargetPath(targetPath);
	const sep = p.includes("?") ? "&" : "?";
	return `${base}${p}${sep}ref=${encodeURIComponent(code)}`;
}

function buildEmbedSnippet(origin: string, defaultRate: number, cookieDays: number): string {
	const base = isSafeHttpUrl(origin) ? origin : "https://your-site.com";
	return `<div data-emdash-affiliate-banner data-rate="${defaultRate}" data-days="${cookieDays}"></div>\n<script src="${base}/_emdash/api/plugins/affiliate-lite/embed-js" defer></script>`;
}

const EMBED_SCRIPT_JS = `(function(){try{var p=new URLSearchParams(window.location.search);var ref=(p.get('ref')||'').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'').slice(0,32);if(ref){var days=30;var el0=document.querySelector('[data-emdash-affiliate-banner]');if(el0&&el0.dataset.days){days=Math.max(1,Math.min(365,parseInt(el0.dataset.days,10)||30));}document.cookie='em_aff_ref='+encodeURIComponent(ref)+'; Path=/; Max-Age='+(days*86400)+'; SameSite=Lax';fetch('/_emdash/api/plugins/affiliate-lite/public-track?ref='+encodeURIComponent(ref),{method:'GET',keepalive:true}).catch(function(){});}document.querySelectorAll('[data-emdash-affiliate-banner]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var rate=el.dataset.rate||'20';var days=el.dataset.days||'30';var box=document.createElement('div');box.style.cssText='max-width:860px;margin:18px auto;padding:22px 24px;border-radius:16px;background:linear-gradient(135deg,#0f172a,#1e3a8a);color:#fff;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between';var left=document.createElement('div');var h=document.createElement('div');h.style.cssText='font-size:18px;font-weight:800;margin-bottom:4px';h.textContent='🤝 Join Our Affiliate Program & Earn '+rate+'% Commission';var sub=document.createElement('div');sub.style.cssText='font-size:13.5px;color:#dbeafe';sub.textContent=days+'-day first-party referral tracking · Transparent single-tier payouts';left.appendChild(h);left.appendChild(sub);box.appendChild(left);el.textContent='';el.appendChild(box);});}catch(e){}})();`;

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, partners, cfg, lastTax] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listPartners(ctx),
		getConfig(ctx),
		ctx.kv.get<TaiwanTaxCalculation>(KV_LAST_TAX_KEY).catch(() => null),
	]);
	const dict = AFFILIATE_LITE_MESSAGES[locale] || AFFILIATE_LITE_MESSAGES.en;
	const t = (key: AffiliateLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || AFFILIATE_LITE_MESSAGES.en[key], vars);

	const totalClicks = partners.reduce((sum, p) => sum + Number(p.clicks || 0), 0);

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-affiliate-lite",
		checklist: [
			{ done: Boolean(cfg.siteOrigin), label: "Site Origin", detail: cfg.siteOrigin || "Set Public Site Origin in Settings" },
			{ done: partners.length > 0, label: t("kpi.partners"), detail: `${partners.length} partner(s)` },
			{ done: Boolean(lastTax), label: "Taiwan Tax Calculator", detail: lastTax ? `NT$ ${lastTax.netPayoutTwd.toLocaleString()}` : "Run 1 test calculation" },
		],
		steps: [
			{ title: "Step 1", description: t("guide.step1") },
			{ title: "Step 2", description: t("guide.step2") },
			{ title: "Step 3", description: t("guide.step3") },
		],
		faq: [
			{
				q: "Does Affiliate Lite require any external network permissions?",
				a: "No. It runs with zero capabilities and zero allowedHosts, storing all partner codes and click counts strictly inside isolated EmDash Sandbox KV.",
			},
			{
				q: "How do I upgrade to full Buyer-Only Auto-Join, White-Label /affiliate Portal, 6-Plugin Sync & Printable Labor Receipts?",
				a: "Upgrade to FastBlog Pro Affiliate Superman (https://fastblog.cc/posts/guide-fastblog-affiliate) for automatic Commerce/Webinar/LMS/Newsletter integration, 8-locale /affiliate Partner Portal, private R2 union certificates, printable Electronic Labor Receipts, annual tax CSV, and 10 native MCP tools.",
			},
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const columns: TableColumn[] = [
		{ key: "code", label: t("table.colCode"), format: "badge" },
		{ key: "name", label: t("table.colName") },
		{ key: "rate", label: t("table.colRate"), format: "badge" },
		{ key: "clicks", label: t("table.colClicks"), format: "badge" },
		{ key: "link", label: t("table.colLink") },
		{ key: "deleteBtn", label: t("delete.btn"), format: "element" },
	];

	const rows = partners.map((p) => ({
		id: p.code,
		code: p.code,
		name: p.name,
		rate: `${p.commissionRatePct}%`,
		clicks: `${p.clicks}`,
		link: buildTrackingLink(cfg.siteOrigin, p.targetPath, p.code),
		deleteBtn: elements.button("delete_partner", t("delete.btn"), { style: "danger", value: p.code }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("kpi.partners"), value: partners.length },
			{ label: t("kpi.clicks"), value: totalClicks },
			{ label: t("kpi.rate"), value: `${cfg.defaultCommissionPct}%` },
		]),
		...guideBlocks,
		blocks.header(t("embed.heading")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedSnippet(cfg.siteOrigin, cfg.defaultCommissionPct, cfg.cookieDays) }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_kol_preset", t("preset.kol"), { style: "primary" }),
			elements.button("load_vip_preset", t("preset.vip")),
		]),
		blocks.header(t("form.heading")),
		blocks.form({
			blockId: "partner_form",
			submit: { label: t("form.submit"), actionId: "save_partner" },
			fields: [
				elements.textInput("name", t("form.name"), { placeholder: "Eric KOL" }),
				elements.textInput("code", t("form.code"), { placeholder: "eric-kol" }),
				elements.textInput("commissionRatePct", t("form.rate"), { placeholder: String(cfg.defaultCommissionPct) }),
				elements.textInput("targetPath", t("form.target"), { placeholder: "/shop" }),
			],
		}),
		blocks.divider(),
		blocks.header(t("tax.heading")),
		...(lastTax
			? [
					blocks.context(
						t("tax.result", {
							gross: lastTax.grossTwd.toLocaleString("en-US"),
							tax: lastTax.incomeTaxTwd.toLocaleString("en-US"),
							nhi: lastTax.nhiPremiumTwd.toLocaleString("en-US"),
							net: lastTax.netPayoutTwd.toLocaleString("en-US"),
							note: lastTax.note,
						}),
					),
				]
			: []),
		blocks.form({
			blockId: "tax_calc_form",
			submit: { label: t("tax.submit"), actionId: "calc_tax" },
			fields: [
				elements.textInput("grossTwd", t("tax.gross"), { placeholder: "25000" }),
				elements.textInput("profileType", t("tax.profile"), { placeholder: "tw_individual" }),
				elements.textInput("unionExempt", t("tax.union"), { placeholder: "no" }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.heading")),
		blocks.table({
			blockId: "partners_table",
			columns,
			rows,
			pageActionId: "partners_page",
			emptyText: t("table.empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertPartnerSchema = z.object({
	code: z.string().min(2).max(32),
	name: z.string().min(1).max(120),
	commissionRatePct: z.number().int().min(1).max(90).default(20),
	targetPath: z.string().max(120).default("/"),
});
const CodeSchema = z.object({ code: z.string().min(1).max(32) });
const TaxCalcSchema = z.object({
	grossTwd: z.number().int().min(0),
	profileType: z.enum(["tw_individual", "tw_company", "non_resident"]).default("tw_individual"),
	unionExempt: z.boolean().default(false),
});
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-track": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				let code = "";
				try {
					code = sanitizeCode(new URL(routeCtx.request.url).searchParams.get("ref"));
				} catch {}
				if (!code) return { ok: false, tracked: false };
				const existing = await ctx.kv.get<AffiliatePartnerRecord>(`${KV_PARTNER_PREFIX}${code}`);
				if (!existing) return { ok: true, tracked: false };
				const next: AffiliatePartnerRecord = {
					...existing,
					clicks: Number(existing.clicks || 0) + 1,
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_PARTNER_PREFIX}${code}`, next);
				return { ok: true, tracked: true, code, clicks: next.clicks };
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
					headers: {
						"content-type": "application/javascript; charset=utf-8",
						"x-content-type-options": "nosniff",
					},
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
				const dict = AFFILIATE_LITE_MESSAGES[locale] || AFFILIATE_LITE_MESSAGES.en;
				const t = (key: AffiliateLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || AFFILIATE_LITE_MESSAGES.en[key], vars);
				const cfg = await getConfig(ctx);

				if (interaction.type === "block_action" && interaction.action_id === "load_kol_preset") {
					const rec: AffiliatePartnerRecord = {
						code: "eric-kol",
						name: "Eric KOL Partner",
						commissionRatePct: cfg.defaultCommissionPct,
						targetPath: "/shop",
						clicks: 0,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_PARTNER_PREFIX}${rec.code}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { name: rec.name, code: rec.code }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "load_vip_preset") {
					const rec: AffiliatePartnerRecord = {
						code: "vip-ambassador",
						name: "VIP Buyer Ambassador",
						commissionRatePct: Math.min(90, cfg.defaultCommissionPct + 5),
						targetPath: "/courses",
						clicks: 0,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_PARTNER_PREFIX}${rec.code}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { name: rec.name, code: rec.code }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_partner") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const name = String(vals.name || "").trim().slice(0, 120);
					const code = sanitizeCode(vals.code || name);
					if (!name || code.length < 2) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const existing = await ctx.kv.get<AffiliatePartnerRecord>(`${KV_PARTNER_PREFIX}${code}`);
					const rate = Math.max(1, Math.min(90, Math.round(Number(vals.commissionRatePct) || cfg.defaultCommissionPct)));
					const rec: AffiliatePartnerRecord = {
						code,
						name,
						commissionRatePct: rate,
						targetPath: sanitizeTargetPath(vals.targetPath || "/"),
						clicks: Number(existing?.clicks || 0),
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_PARTNER_PREFIX}${code}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { name, code, rate }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "calc_tax") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const gross = Math.max(0, Math.round(Number(vals.grossTwd) || 0));
					const rawProf = String(vals.profileType || "tw_individual").trim();
					const profileType: TaxProfileType =
						rawProf === "tw_company" || rawProf === "non_resident" ? rawProf : "tw_individual";
					const unionExempt = /^(yes|true|1|y)$/i.test(String(vals.unionExempt || "").trim());
					const calc = calculateTaiwanPayoutTax({ grossTwd: gross, profileType, unionExempt });
					await ctx.kv.set(KV_LAST_TAX_KEY, calc);
					return renderAdmin(routeCtx, ctx, {
						message: t("toast.taxCalc", { net: calc.netPayoutTwd.toLocaleString("en-US") }),
						type: "success",
					});
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_partner") {
					const code = sanitizeCode(interaction.value);
					if (code) {
						await ctx.kv.delete(`${KV_PARTNER_PREFIX}${code}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { code }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-partners": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const [partners, cfg] = await Promise.all([listPartners(ctx), getConfig(ctx)]);
				return {
					items: partners.map((p) => ({
						...p,
						trackingUrl: buildTrackingLink(cfg.siteOrigin, p.targetPath, p.code),
					})),
				};
			},
		}),
		"mcp-upsert-partner": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertPartnerSchema.parse(routeCtx.input || {});
				const code = sanitizeCode(parsed.code);
				const existing = await ctx.kv.get<AffiliatePartnerRecord>(`${KV_PARTNER_PREFIX}${code}`);
				const rec: AffiliatePartnerRecord = {
					code,
					name: parsed.name,
					commissionRatePct: parsed.commissionRatePct,
					targetPath: sanitizeTargetPath(parsed.targetPath),
					clicks: Number(existing?.clicks || 0),
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_PARTNER_PREFIX}${code}`, rec);
				const cfg = await getConfig(ctx);
				return { ok: true, partner: rec, trackingUrl: buildTrackingLink(cfg.siteOrigin, rec.targetPath, rec.code) };
			},
		}),
		"mcp-delete-partner": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { code: raw } = CodeSchema.parse(routeCtx.input || {});
				const code = sanitizeCode(raw);
				if (code) await ctx.kv.delete(`${KV_PARTNER_PREFIX}${code}`);
				return { ok: true, deletedCode: code };
			},
		}),
		"mcp-calculate-tax": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx) => {
				const parsed = TaxCalcSchema.parse(routeCtx.input || {});
				return { ok: true, calculation: calculateTaiwanPayoutTax(parsed) };
			},
		}),
	},
	mcp: {
		tools: {
			list_partners: {
				description: "List all affiliate partners, commission rates, click counts, and tracking URLs.",
				route: "mcp-list-partners",
				input: EmptySchema,
			},
			upsert_partner: {
				description: "Create or update an affiliate partner code, commission percentage, and default target path.",
				route: "mcp-upsert-partner",
				input: UpsertPartnerSchema,
			},
			delete_partner: {
				description: "Delete an affiliate partner record by referral code.",
				route: "mcp-delete-partner",
				input: CodeSchema,
				destructive: true,
			},
			calculate_payout_tax: {
				description: "Calculate Taiwan affiliate payout withholding tax (9A 10%, 2.11% NHI with union exemption, B2B 0%, or 20% non-resident).",
				route: "mcp-calculate-tax",
				input: TaxCalcSchema,
			},
		},
	},
};

export default plugin;
