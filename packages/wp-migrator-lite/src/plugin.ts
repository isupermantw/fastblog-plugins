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
import { WP_MIGRATOR_LITE_MESSAGES, type WpMigratorLiteMsgKey } from "./i18n-messages.js";
import { buildRedirectCsv, htmlToPortableText, parseWxrXml } from "./wxr-parser.js";

const KV_HISTORY_KEY = "import_history";
const KV_LAST_CSV_KEY = "last_redirect_csv";

interface ImportRunRecord {
	at: string;
	mode: "dryrun" | "import";
	found: number;
	imported: number;
	skipped: number;
}

async function loadHistory(ctx: PluginContext): Promise<ImportRunRecord[]> {
	const raw = await ctx.kv.get<ImportRunRecord[]>(KV_HISTORY_KEY).catch(() => null);
	return Array.isArray(raw) ? raw : [];
}

async function recordRun(ctx: PluginContext, run: ImportRunRecord, csv: string) {
	const prev = await loadHistory(ctx);
	await Promise.all([
		ctx.kv.set(KV_HISTORY_KEY, [run, ...prev].slice(0, 20)),
		ctx.kv.set(KV_LAST_CSV_KEY, csv),
	]);
}

async function loadSettings(ctx: PluginContext) {
	const [collection, defaultStatus] = await Promise.all([
		ctx.settings.get<string>("targetCollection").catch(() => "posts"),
		ctx.settings.get<string>("defaultStatus").catch(() => "draft"),
	]);
	return {
		collection: String(collection || "posts").trim() || "posts",
		defaultStatus: defaultStatus === "published" ? "published" : "draft",
	};
}

async function runImportBatch(ctx: PluginContext, xml: string, dryRun: boolean, limit = 20) {
	const parsed = parseWxrXml(xml, Math.max(1, Math.min(20, limit)));
	const csv = buildRedirectCsv(parsed);
	if (dryRun || parsed.length === 0) {
		const run: ImportRunRecord = {
			at: new Date().toISOString(),
			mode: "dryrun",
			found: parsed.length,
			imported: 0,
			skipped: 0,
		};
		if (parsed.length > 0) await recordRun(ctx, run, csv);
		return { ok: true, dryRun: true, found: parsed.length, imported: 0, skipped: 0, redirectCsv: csv, posts: parsed.map((p) => ({ title: p.title, slug: p.slug })) };
	}

	const settings = await loadSettings(ctx);
	const contentApi = ctx.content;
	if (!contentApi || !contentApi.create) {
		return { ok: false, dryRun: false, found: parsed.length, imported: 0, skipped: 0, redirectCsv: csv, error: "Content write capability unavailable." };
	}
	const existing = await contentApi.list(settings.collection, { limit: 200 }).catch(() => ({ items: [] as Array<Record<string, unknown>> }));
	const existingSlugs = new Set<string>(
		(Array.isArray((existing as { items?: unknown[] })?.items) ? (existing as { items: Array<Record<string, unknown>> }).items : [])
			.map((it) => String((it.data as Record<string, unknown> | undefined)?.slug || it.slug || "").toLowerCase())
			.filter(Boolean),
	);

	let imported = 0;
	let skipped = 0;
	for (const item of parsed) {
		if (existingSlugs.has(item.slug.toLowerCase())) {
			skipped++;
			continue;
		}
		await contentApi.create(settings.collection, {
			title: item.title,
			slug: item.slug,
			excerpt: item.excerpt || item.title,
			content: htmlToPortableText(item.html),
		});
		existingSlugs.add(item.slug.toLowerCase());
		imported++;
	}

	const run: ImportRunRecord = {
		at: new Date().toISOString(),
		mode: "import",
		found: parsed.length,
		imported,
		skipped,
	};
	await recordRun(ctx, run, csv);
	return { ok: true, dryRun: false, found: parsed.length, imported, skipped, redirectCsv: csv };
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, history, lastCsv] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		loadHistory(ctx),
		ctx.kv.get<string>(KV_LAST_CSV_KEY).catch(() => ""),
	]);
	const dict = WP_MIGRATOR_LITE_MESSAGES[locale] || WP_MIGRATOR_LITE_MESSAGES.en;
	const t = (key: WpMigratorLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || WP_MIGRATOR_LITE_MESSAGES.en[key], vars);

	const totalImported = history.reduce((acc, r) => acc + r.imported, 0);
	const totalSkipped = history.reduce((acc, r) => acc + r.skipped, 0);

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-wp-migrator-lite",
		checklist: [
			{ done: history.length > 0, label: t("mode.dryrun"), detail: `${history.length} run(s)` },
			{ done: totalImported > 0, label: t("stats.imported"), detail: `${totalImported} post(s)` },
			{ done: Boolean(lastCsv), label: t("csv.header"), detail: lastCsv ? "Ready to copy" : "Run preview first" },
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
		{ key: "at", label: t("col.time") },
		{ key: "mode", label: t("col.mode"), format: "badge" },
		{ key: "imported", label: t("col.imported") },
		{ key: "skipped", label: t("col.skipped") },
	];

	const rows = history.map((r, idx) => ({
		id: `run-${idx}`,
		at: r.at.slice(0, 19).replace("T", " "),
		mode: r.mode,
		imported: String(r.imported),
		skipped: String(r.skipped),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.runs"), value: history.length },
			{ label: t("stats.imported"), value: totalImported },
			{ label: t("stats.skipped"), value: totalSkipped },
		]),
		...guideBlocks,
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "wxr_import_form",
			submit: { label: t("form.submit"), actionId: "run_wxr_import" },
			fields: [
				elements.select("mode", t("field.mode"), [
					{ value: "dryrun", label: t("mode.dryrun") },
					{ value: "import", label: t("mode.import") },
				], { initialValue: "dryrun" }),
				elements.textInput("xml", t("field.xml"), { placeholder: t("field.xmlPh"), multiline: true }),
			],
		}),
	];

	if (lastCsv) {
		pageBlocks.push(
			blocks.divider(),
			blocks.header(t("csv.header")),
			blocks.code({ code: lastCsv }),
		);
	}

	pageBlocks.push(
		blocks.divider(),
		blocks.header(t("history.header")),
		blocks.table({
			blockId: "history_table",
			columns,
			rows,
			pageActionId: "history_page",
			emptyText: t("empty"),
		}),
	);

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const PreviewWxrSchema = z.object({ xml: z.string().min(1), limit: z.number().int().min(1).max(20).default(20) });
const ImportWxrSchema = z.object({ xml: z.string().min(1), limit: z.number().int().min(1).max(20).default(20) });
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
				const dict = WP_MIGRATOR_LITE_MESSAGES[locale] || WP_MIGRATOR_LITE_MESSAGES.en;
				const t = (key: WpMigratorLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || WP_MIGRATOR_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "run_wxr_import") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const xml = String(vals.xml || "").trim();
					const dryRun = vals.mode !== "import";
					const res = await runImportBatch(ctx, xml, dryRun, 20);
					if (res.found === 0) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.empty"), type: "error" });
					}
					return renderAdmin(routeCtx, ctx, {
						message: dryRun
							? t("toast.preview", { found: res.found })
							: t("toast.imported", { imported: res.imported, skipped: res.skipped }),
						type: "success",
					});
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-preview-wxr": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { xml, limit } = PreviewWxrSchema.parse(routeCtx.input || {});
				return runImportBatch(ctx, xml, true, limit);
			},
		}),
		"mcp-import-wxr": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { xml, limit } = ImportWxrSchema.parse(routeCtx.input || {});
				return runImportBatch(ctx, xml, false, limit);
			},
		}),
		"mcp-history": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ history: await loadHistory(ctx) }),
		}),
	},
	mcp: {
		tools: {
			preview_wxr: {
				description: "Dry-run parse WordPress WXR XML and return detected posts plus 301 redirect CSV.",
				route: "mcp-preview-wxr",
				input: PreviewWxrSchema,
			},
			import_wxr_batch: {
				description: "Import up to 20 WordPress WXR posts into EmDash PortableText with slug deduplication.",
				route: "mcp-import-wxr",
				input: ImportWxrSchema,
			},
			get_import_history: {
				description: "Return recent WP Migrator Lite import runs.",
				route: "mcp-history",
				input: EmptySchema,
			},
		},
	},
};

export default plugin;
