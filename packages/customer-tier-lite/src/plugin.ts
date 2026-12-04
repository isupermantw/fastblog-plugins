import {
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
import { CUSTOMER_TIER_LITE_MESSAGES, type CustomerTierLiteMsgKey } from "./i18n-messages.js";

const KV_CUST_PREFIX = "cust:";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type CustomerTier = "VIP" | "Gold" | "Silver" | "Bronze";

export interface CustomerRecord {
	email: string;
	name: string;
	totalSpend: number;
	orderCount: number;
	tier: CustomerTier;
	lastNote: string;
	updatedAt: string;
}

async function loadThresholds(ctx: PluginContext) {
	const [vip, gold, silver] = await Promise.all([
		ctx.settings.get<number>("vipThreshold").catch(() => 500),
		ctx.settings.get<number>("goldThreshold").catch(() => 200),
		ctx.settings.get<number>("silverThreshold").catch(() => 50),
	]);
	return {
		vip: Math.max(1, Number(vip) || 500),
		gold: Math.max(1, Number(gold) || 200),
		silver: Math.max(1, Number(silver) || 50),
	};
}

function computeTier(spend: number, thresholds: { vip: number; gold: number; silver: number }): CustomerTier {
	if (spend >= thresholds.vip) return "VIP";
	if (spend >= thresholds.gold) return "Gold";
	if (spend >= thresholds.silver) return "Silver";
	return "Bronze";
}

function safeCsvCell(raw: string | number): string {
	let s = String(raw ?? "");
	if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, "\"\"")}"`;
	return s;
}

function buildSafeCustomerCsv(customers: CustomerRecord[]): string {
	const lines = ["email,name,tier,order_count,total_spend,last_note,updated_at"];
	for (const c of customers) {
		lines.push(
			[c.email, c.name, c.tier, c.orderCount, c.totalSpend, c.lastNote, c.updatedAt]
				.map(safeCsvCell)
				.join(","),
		);
	}
	return lines.join("\n");
}

async function listCustomers(ctx: PluginContext): Promise<CustomerRecord[]> {
	const entries = await ctx.kv.list(KV_CUST_PREFIX);
	const out: CustomerRecord[] = [];
	for (const e of entries) {
		const v = e.value as CustomerRecord | null;
		if (v && typeof v.email === "string") out.push(v);
	}
	out.sort((a, b) => (b.totalSpend || 0) - (a.totalSpend || 0));
	return out;
}

async function upsertPurchase(
	ctx: PluginContext,
	emailRaw: string,
	nameRaw: string,
	amount: number,
	note: string,
): Promise<CustomerRecord> {
	const email = emailRaw.trim().toLowerCase();
	const [existing, thresholds] = await Promise.all([
		ctx.kv.get<CustomerRecord>(`${KV_CUST_PREFIX}${email}`),
		loadThresholds(ctx),
	]);
	const totalSpend = Math.round(((existing?.totalSpend || 0) + Math.max(0, amount)) * 100) / 100;
	const orderCount = (existing?.orderCount || 0) + (amount > 0 ? 1 : existing ? 0 : 1);
	const rec: CustomerRecord = {
		email,
		name: nameRaw.trim() || existing?.name || "",
		totalSpend,
		orderCount,
		tier: computeTier(totalSpend, thresholds),
		lastNote: note.trim() || existing?.lastNote || "",
		updatedAt: new Date().toISOString(),
	};
	await ctx.kv.set(`${KV_CUST_PREFIX}${email}`, rec);
	return rec;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	opts?: { toast?: { message: string; type: "success" | "error" | "info" }; showCsv?: boolean },
): Promise<BlockResponse> {
	const [locale, guideState, customers, thresholds] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listCustomers(ctx),
		loadThresholds(ctx),
	]);
	const dict = CUSTOMER_TIER_LITE_MESSAGES[locale] || CUSTOMER_TIER_LITE_MESSAGES.en;
	const t = (key: CustomerTierLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || CUSTOMER_TIER_LITE_MESSAGES.en[key], vars);

	const vipCount = customers.filter((c) => c.tier === "VIP").length;
	const goldCount = customers.filter((c) => c.tier === "Gold").length;
	const totalRev = Math.round(customers.reduce((s, c) => s + (c.totalSpend || 0), 0) * 100) / 100;

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-customer-tier-lite",
		checklist: [
			{ done: true, label: "Tier Thresholds", detail: `VIP >= ${thresholds.vip} · Gold >= ${thresholds.gold} · Silver >= ${thresholds.silver}` },
			{ done: customers.length > 0, label: t("stats.customers"), detail: `${customers.length} customer(s)` },
			{ done: vipCount > 0, label: t("stats.vip"), detail: `${vipCount} VIP` },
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
		{ key: "tier", label: t("col.tier"), format: "badge" },
		{ key: "orders", label: t("col.orders") },
		{ key: "spend", label: t("col.spend") },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = customers.slice(0, 100).map((c) => ({
		id: c.email,
		email: c.email,
		name: c.name || "-",
		tier: c.tier,
		orders: String(c.orderCount),
		spend: String(c.totalSpend),
		deleteBtn: elements.button("delete_customer", t("btn.delete"), { style: "danger", value: c.email }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.customers"), value: customers.length },
			{ label: t("stats.vip"), value: vipCount },
			{ label: t("stats.gold"), value: goldCount },
			{ label: t("stats.revenue"), value: totalRev },
		]),
		...guideBlocks,
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "purchase_form",
			submit: { label: t("form.submit"), actionId: "record_purchase" },
			fields: [
				elements.textInput("email", t("field.email"), { placeholder: t("field.emailPh") }),
				elements.textInput("name", t("field.name"), { placeholder: t("field.namePh") }),
				elements.numberInput("amount", t("field.amount"), { initialValue: 99, min: 0, max: 10000000 }),
				elements.textInput("note", t("field.note"), { placeholder: t("field.notePh") }),
			],
		}),
		blocks.actions([
			elements.button("export_csv", t("btn.csv"), { style: "secondary" }),
		]),
	];

	if (opts?.showCsv) {
		pageBlocks.push(
			blocks.header(t("csv.header")),
			blocks.code({ code: buildSafeCustomerCsv(customers) }),
		);
	}

	pageBlocks.push(
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "customers_table",
			columns,
			rows,
			pageActionId: "customers_page",
			emptyText: t("empty"),
		}),
	);

	return { blocks: pageBlocks, ...(opts?.toast ? { toast: opts.toast } : {}) };
}

const RecordPurchaseSchema = z.object({
	email: z.string().email(),
	name: z.string().default(""),
	amount: z.number().min(0),
	note: z.string().default(""),
});
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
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
				const dict = CUSTOMER_TIER_LITE_MESSAGES[locale] || CUSTOMER_TIER_LITE_MESSAGES.en;
				const t = (key: CustomerTierLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || CUSTOMER_TIER_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "record_purchase") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const email = String(vals.email || "").trim().toLowerCase();
					const amount = Number(vals.amount);
					if (!EMAIL_RE.test(email) || !Number.isFinite(amount) || amount < 0) {
						return renderAdmin(routeCtx, ctx, { toast: { message: t("toast.invalid"), type: "error" } });
					}
					const rec = await upsertPurchase(ctx, email, String(vals.name || ""), amount, String(vals.note || ""));
					return renderAdmin(routeCtx, ctx, {
						toast: { message: t("toast.saved", { email: rec.email, tier: rec.tier }), type: "success" },
					});
				}

				if (interaction.type === "block_action" && interaction.action_id === "export_csv") {
					return renderAdmin(routeCtx, ctx, {
						showCsv: true,
						toast: { message: t("toast.csv"), type: "info" },
					});
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_customer") {
					const email = String(interaction.value || "").trim().toLowerCase();
					if (email) {
						await ctx.kv.delete(`${KV_CUST_PREFIX}${email}`);
						return renderAdmin(routeCtx, ctx, { toast: { message: t("toast.deleted", { email }), type: "info" } });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-customers": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ customers: await listCustomers(ctx) }),
		}),
		"mcp-record-purchase": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = RecordPurchaseSchema.parse(routeCtx.input || {});
				const rec = await upsertPurchase(ctx, parsed.email, parsed.name, parsed.amount, parsed.note);
				return { ok: true, customer: rec };
			},
		}),
		"mcp-tier-summary": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const customers = await listCustomers(ctx);
				return {
					totalCustomers: customers.length,
					totalSpend: Math.round(customers.reduce((s, c) => s + c.totalSpend, 0) * 100) / 100,
					tiers: {
						VIP: customers.filter((c) => c.tier === "VIP").length,
						Gold: customers.filter((c) => c.tier === "Gold").length,
						Silver: customers.filter((c) => c.tier === "Silver").length,
						Bronze: customers.filter((c) => c.tier === "Bronze").length,
					},
				};
			},
		}),
		"mcp-export-csv": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const customers = await listCustomers(ctx);
				return { count: customers.length, csv: buildSafeCustomerCsv(customers) };
			},
		}),
	},
	mcp: {
		tools: {
			list_customers: {
				description: "List all customers sorted by cumulative spend.",
				route: "mcp-list-customers",
				input: EmptySchema,
			},
			record_purchase: {
				description: "Record a customer purchase and automatically recompute VIP/Gold/Silver/Bronze tier.",
				route: "mcp-record-purchase",
				input: RecordPurchaseSchema,
			},
			get_tier_summary: {
				description: "Get customer counts and total spend grouped by VIP, Gold, Silver, and Bronze tiers.",
				route: "mcp-tier-summary",
				input: EmptySchema,
			},
			export_csv: {
				description: "Generate a formula-injection-safe CSV export of all customers and tiers.",
				route: "mcp-export-csv",
				input: EmptySchema,
			},
		},
	},
};

export default plugin;
