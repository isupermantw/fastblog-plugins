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
import { AD_LITE_MESSAGES, type AdLiteMsgKey } from "./i18n-messages.js";

const KV_SLOT_PREFIX = "slot:";

export interface AdSlotRecord {
	id: string;
	name: string;
	position: "top" | "after_paragraph" | "bottom";
	paragraphIndex: number;
	device: "all" | "desktop" | "mobile";
	html: string;
	enabled: boolean;
	updatedAt: string;
}

function makeSlotId(raw?: string): string {
	const clean = String(raw || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40);
	if (clean) return clean;
	const bytes = new Uint8Array(4);
	crypto.getRandomValues(bytes);
	return `slot-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

async function listSlots(ctx: PluginContext): Promise<AdSlotRecord[]> {
	const items = await ctx.kv.list(KV_SLOT_PREFIX);
	const out: AdSlotRecord[] = [];
	for (const entry of items) {
		const val = entry.value as AdSlotRecord | null;
		if (val && typeof val.id === "string" && typeof val.html === "string") {
			out.push(val);
		}
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function loadSettings(ctx: PluginContext): Promise<{ siteOrigin: string; articleSelector: string }> {
	const [origin, selector] = await Promise.all([
		ctx.settings.get<string>("siteOrigin").catch(() => ""),
		ctx.settings.get<string>("articleSelector").catch(() => "article, main"),
	]);
	return {
		siteOrigin: String(origin || "").trim().replace(/\/+$/, ""),
		articleSelector: String(selector || "article, main").trim() || "article, main",
	};
}

function buildEmbedCode(origin: string): string {
	const base = origin || "https://your-site.com";
	return `<script src="${base}/_emdash/api/plugins/ad-inserter-lite/embed-js" defer></script>`;
}

function buildEmbedScript(slots: AdSlotRecord[], articleSelector: string): string {
	const payload = JSON.stringify({
		selector: articleSelector,
		slots: slots.filter((s) => s.enabled).map((s) => ({
			id: s.id,
			position: s.position,
			paragraphIndex: s.paragraphIndex,
			device: s.device,
			html: s.html,
		})),
	});
	return `(function(){try{var cfg=${payload};var isMobile=window.innerWidth<768;var root=document.querySelector(cfg.selector);if(!root)return;cfg.slots.forEach(function(s){if(s.device==='desktop'&&isMobile)return;if(s.device==='mobile'&&!isMobile)return;if(document.querySelector('[data-emdash-ad="'+s.id+'"]'))return;var box=document.createElement('div');box.setAttribute('data-emdash-ad',s.id);box.style.margin='16px 0';box.innerHTML=s.html;if(s.position==='top'){root.prepend(box);}else if(s.position==='bottom'){root.append(box);}else{var ps=root.querySelectorAll('p');var idx=Math.max(1,Number(s.paragraphIndex)||2)-1;if(ps[idx]&&ps[idx].parentNode){ps[idx].parentNode.insertBefore(box,ps[idx].nextSibling);}else{root.append(box);}}});}catch(e){}})();`;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, slots, settings] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listSlots(ctx),
		loadSettings(ctx),
	]);
	const dict = AD_LITE_MESSAGES[locale] || AD_LITE_MESSAGES.en;
	const t = (key: AdLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || AD_LITE_MESSAGES.en[key], vars);

	const activeCount = slots.filter((s) => s.enabled).length;
	const embedCode = buildEmbedCode(settings.siteOrigin);

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-ad-inserter-lite",
		checklist: [
			{ done: Boolean(settings.siteOrigin), label: "Site Origin", detail: settings.siteOrigin || "Set Public Site Origin in Settings" },
			{ done: slots.length > 0, label: t("stats.total"), detail: `${slots.length} slot(s)` },
			{ done: activeCount > 0, label: t("stats.active"), detail: `${activeCount} active` },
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
		{ key: "name", label: t("col.name") },
		{ key: "position", label: t("col.position"), format: "badge" },
		{ key: "device", label: t("col.device"), format: "badge" },
		{ key: "status", label: t("col.status"), format: "badge" },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = slots.map((s) => ({
		id: s.id,
		name: `${s.name} (${s.id})`,
		position: s.position === "after_paragraph" ? `P#${s.paragraphIndex}` : s.position,
		device: s.device,
		status: s.enabled ? t("status.on") : t("status.off"),
		deleteBtn: elements.button("delete_slot", t("btn.delete"), { style: "danger", value: s.id }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.total"), value: slots.length },
			{ label: t("stats.active"), value: activeCount },
			{ label: t("stats.desktop"), value: slots.filter((s) => s.device !== "mobile").length },
		]),
		...guideBlocks,
		blocks.header(t("embed.header")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: embedCode }),
		blocks.divider(),
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "slot_form",
			submit: { label: t("form.submit"), actionId: "save_slot" },
			fields: [
				elements.textInput("name", t("field.name"), { placeholder: t("field.namePh") }),
				elements.select("position", t("field.position"), [
					{ value: "top", label: t("pos.top") },
					{ value: "after_paragraph", label: t("pos.after_p") },
					{ value: "bottom", label: t("pos.bottom") },
				], { initialValue: "after_paragraph" }),
				elements.numberInput("paragraphIndex", t("field.paragraph"), { initialValue: 2, min: 1, max: 50 }),
				elements.select("device", t("field.device"), [
					{ value: "all", label: t("dev.all") },
					{ value: "desktop", label: t("dev.desktop") },
					{ value: "mobile", label: t("dev.mobile") },
				], { initialValue: "all" }),
				elements.textInput("html", t("field.html"), { placeholder: t("field.htmlPh"), multiline: true }),
				elements.toggle("enabled", t("field.enabled"), { initialValue: true }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "slots_table",
			columns,
			rows,
			pageActionId: "slots_page",
			emptyText: t("empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertSlotSchema = z.object({
	id: z.string().optional(),
	name: z.string().min(1),
	position: z.enum(["top", "after_paragraph", "bottom"]).default("after_paragraph"),
	paragraphIndex: z.number().int().min(1).max(50).default(2),
	device: z.enum(["all", "desktop", "mobile"]).default("all"),
	html: z.string().min(1),
	enabled: z.boolean().default(true),
});

const DeleteSlotSchema = z.object({ id: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-slots": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => {
				const [slots, settings] = await Promise.all([listSlots(ctx), loadSettings(ctx)]);
				return {
					selector: settings.articleSelector,
					slots: slots.filter((s) => s.enabled),
				};
			},
		}),
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => {
				const [slots, settings] = await Promise.all([listSlots(ctx), loadSettings(ctx)]);
				return pluginResponse({
					status: 200,
					headers: {
						"content-type": "application/javascript; charset=utf-8",
						"cache-control": "public, max-age=60, s-maxage=60",
					},
					body: { kind: "text", value: buildEmbedScript(slots, settings.articleSelector) },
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
				if (guideRes.handled) {
					return renderAdmin(routeCtx, ctx);
				}
				const locale = await resolveSandboxUiLocale(routeCtx, ctx);
				const dict = AD_LITE_MESSAGES[locale] || AD_LITE_MESSAGES.en;
				const t = (key: AdLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || AD_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "save_slot") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const name = String(vals.name || "").trim();
					const html = String(vals.html || "").trim();
					if (!name || !html) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const id = makeSlotId(name);
					const rec: AdSlotRecord = {
						id,
						name,
						position: vals.position === "top" || vals.position === "bottom" ? vals.position : "after_paragraph",
						paragraphIndex: Math.max(1, Math.min(50, Number(vals.paragraphIndex) || 2)),
						device: vals.device === "desktop" || vals.device === "mobile" ? vals.device : "all",
						html,
						enabled: vals.enabled !== false,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_SLOT_PREFIX}${id}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { name }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_slot") {
					const id = String(interaction.value || "").trim();
					if (id) {
						await ctx.kv.delete(`${KV_SLOT_PREFIX}${id}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { id }), type: "info" });
					}
				}

				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-slots": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ slots: await listSlots(ctx) }),
		}),
		"mcp-upsert-slot": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertSlotSchema.parse(routeCtx.input || {});
				const id = makeSlotId(parsed.id || parsed.name);
				const rec: AdSlotRecord = { ...parsed, id, updatedAt: new Date().toISOString() };
				await ctx.kv.set(`${KV_SLOT_PREFIX}${id}`, rec);
				return { ok: true, slot: rec };
			},
		}),
		"mcp-delete-slot": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { id } = DeleteSlotSchema.parse(routeCtx.input || {});
				await ctx.kv.delete(`${KV_SLOT_PREFIX}${id}`);
				return { ok: true, deletedId: id };
			},
		}),
		"mcp-get-embed": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const settings = await loadSettings(ctx);
				return { embedHtml: buildEmbedCode(settings.siteOrigin), articleSelector: settings.articleSelector };
			},
		}),
	},
	mcp: {
		tools: {
			list_slots: {
				description: "List all configured ad slots in Ad Inserter Lite.",
				route: "mcp-list-slots",
				input: EmptySchema,
			},
			upsert_slot: {
				description: "Create or update an ad slot with position, device targeting, and HTML.",
				route: "mcp-upsert-slot",
				input: UpsertSlotSchema,
			},
			delete_slot: {
				description: "Delete an ad slot by ID.",
				route: "mcp-delete-slot",
				input: DeleteSlotSchema,
			},
			get_embed_code: {
				description: "Get the 1-line HTML script snippet to enable Ad Inserter Lite on your site.",
				route: "mcp-get-embed",
				input: EmptySchema,
			},
		},
	},
};

export default plugin;
