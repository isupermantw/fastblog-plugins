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
import { NAV_LITE_MESSAGES, type NavLiteMsgKey } from "./i18n-messages.js";

const KV_ITEMS = "nav:items";
const KV_STYLE = "nav:style";
const SAFE_HEX_RE = /^#[0-9a-fA-F]{3,8}$/;

export interface LiteNavItem {
	id: string;
	label: string;
	url: string;
	badge?: string;
	openInNewTab?: boolean;
}

export interface LiteNavStyle {
	brandName: string;
	accentColor: string;
	ctaLabel: string;
	ctaUrl: string;
	sticky: boolean;
}

export function sanitizeLiteUrl(raw: string): string | null {
	const u = String(raw || "").trim();
	if (!u) return null;
	if (u.startsWith("/") && !u.startsWith("//")) return u;
	if (u.startsWith("#")) return u;
	try {
		const parsed = new URL(u);
		if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
	} catch {}
	return null;
}

const PRESETS: Record<string, { name: string; items: LiteNavItem[] }> = {
	saas: {
		name: "Brand Showcase",
		items: [
			{ id: "nav_home", label: "Home", url: "/" },
			{ id: "nav_features", label: "Features", url: "/#features", badge: "NEW" },
			{ id: "nav_pricing", label: "Pricing", url: "/#pricing" },
			{ id: "nav_blog", label: "Blog", url: "/posts" },
		],
	},
	blog: {
		name: "Minimal Blog",
		items: [
			{ id: "nav_home", label: "Home", url: "/" },
			{ id: "nav_posts", label: "Articles", url: "/posts" },
			{ id: "nav_about", label: "About", url: "/about" },
		],
	},
};

async function loadItems(ctx: PluginContext): Promise<LiteNavItem[]> {
	const saved = await ctx.kv.get<LiteNavItem[]>(KV_ITEMS);
	return Array.isArray(saved) ? saved : [];
}

async function saveItems(ctx: PluginContext, items: LiteNavItem[]): Promise<LiteNavItem[]> {
	const clean = items.slice(0, 24);
	await ctx.kv.set(KV_ITEMS, clean);
	return clean;
}

async function loadStyle(ctx: PluginContext): Promise<LiteNavStyle> {
	const saved = (await ctx.kv.get<Partial<LiteNavStyle>>(KV_STYLE)) || {};
	const brand = String(saved.brandName || (await ctx.settings.get("brandName")) || "My EmDash Site").trim().slice(0, 48);
	const rawAccent = String(saved.accentColor || (await ctx.settings.get("accentColor")) || "#4f46e5").trim();
	const ctaLabel = String(saved.ctaLabel || (await ctx.settings.get("ctaLabel")) || "Get Started").trim().slice(0, 40);
	const ctaUrl = sanitizeLiteUrl(String(saved.ctaUrl || (await ctx.settings.get("ctaUrl")) || "/shop")) || "/shop";
	return {
		brandName: brand,
		accentColor: SAFE_HEX_RE.test(rawAccent) ? rawAccent : "#4f46e5",
		ctaLabel,
		ctaUrl,
		sticky: saved.sticky !== false,
	};
}

export function buildLiteEmbedJs(items: LiteNavItem[], style: LiteNavStyle): string {
	const payload = JSON.stringify({ items, style });
	return `(function(){
if(document.getElementById("fbn-lite-bar"))return;
var d=${payload};
var st=document.createElement("style");
st.textContent="#fbn-lite-bar{position:"+(d.style.sticky?"sticky":"relative")+";top:0;z-index:9990;background:#fff;color:#0f172a;border-bottom:1px solid #e2e8f0;font-family:system-ui,-apple-system,sans-serif}#fbn-lite-bar .in{max-width:1160px;margin:0 auto;padding:0 16px;height:60px;display:flex;align-items:center;justify-content:space-between;gap:12px}#fbn-lite-bar a{text-decoration:none;color:inherit}#fbn-lite-bar .links{display:flex;gap:14px;align-items:center}#fbn-lite-bar .cta{padding:8px 16px;border-radius:999px;background:"+d.style.accentColor+";color:#fff;font-weight:700;font-size:13px}#fbn-lite-bar .burger{display:none;border:1px solid #cbd5e1;background:#fff;border-radius:8px;width:38px;height:38px;font-size:18px;cursor:pointer}#fbn-lite-drawer{display:none;position:fixed;inset:0;z-index:9998;background:rgba(15,23,42,.5)}#fbn-lite-drawer.open{display:block}#fbn-lite-drawer .panel{position:fixed;top:0;right:0;bottom:0;width:min(300px,84vw);background:#fff;padding:18px;display:flex;flex-direction:column;gap:10px}@media(max-width:900px){#fbn-lite-bar .links,#fbn-lite-bar .cta{display:none}#fbn-lite-bar .burger{display:inline-flex;align-items:center;justify-content:center}}";
document.head.appendChild(st);
var nav=document.createElement("nav");nav.id="fbn-lite-bar";nav.setAttribute("aria-label","Main Navigation");
var linksHtml=d.items.map(function(i){return '<a href="'+i.url+'"'+(i.openInNewTab?' target="_blank" rel="noopener noreferrer"':'')+'>'+i.label+(i.badge?' <span style="font-size:10px;padding:1px 6px;border-radius:999px;background:#ef4444;color:#fff;font-weight:800">'+i.badge+'</span>':'')+'</a>';}).join("");
nav.innerHTML='<div class="in"><a href="/" style="font-weight:900;font-size:16px">'+d.style.brandName+'</a><div class="links">'+linksHtml+'</div><div style="display:flex;gap:8px;align-items:center"><a class="cta" href="'+d.style.ctaUrl+'">'+d.style.ctaLabel+'</a><button type="button" class="burger" id="fbn-lite-burger" aria-label="Menu">☰</button></div></div>';
document.body.prepend(nav);
var dr=document.createElement("div");dr.id="fbn-lite-drawer";
dr.innerHTML='<div class="panel"><div style="display:flex;justify-content:space-between;align-items:center"><strong>'+d.style.brandName+'</strong><button type="button" id="fbn-lite-close" style="border:0;background:#f1f5f9;width:32px;height:32px;border-radius:8px;cursor:pointer">✕</button></div>'+d.items.map(function(i){return '<a href="'+i.url+'" style="padding:10px 4px;border-bottom:1px solid #f1f5f9;font-weight:700;text-decoration:none;color:#0f172a">'+i.label+'</a>';}).join("")+'<a href="'+d.style.ctaUrl+'" style="margin-top:8px;text-align:center;padding:10px;border-radius:999px;background:'+d.style.accentColor+';color:#fff;font-weight:800;text-decoration:none">'+d.style.ctaLabel+'</a></div>';
document.body.appendChild(dr);
var b=document.getElementById("fbn-lite-burger"),c=document.getElementById("fbn-lite-close");
if(b)b.onclick=function(){dr.classList.add("open");};
if(c)c.onclick=function(){dr.classList.remove("open");};
dr.onclick=function(e){if(e.target===dr)dr.classList.remove("open");};
})();`;
}

function jsonRes(status: number, body: unknown) {
	return pluginResponse({
		status,
		headers: { "content-type": "application/json; charset=utf-8" },
		body: { kind: "text", value: JSON.stringify(body) },
	});
}

const EmptySchema = z.object({});
const UpsertItemSchema = z.object({
	id: z.string().optional(),
	label: z.string().min(1).max(64),
	url: z.string().min(1).max(240),
	badge: z.string().max(16).optional(),
	openInNewTab: z.boolean().optional(),
});
const ReplaceTreeSchema = z.object({
	items: z.array(UpsertItemSchema).max(24),
});
const DeleteItemSchema = z.object({ id: z.string().min(1) });
const StyleSchema = z.object({
	brandName: z.string().min(1).max(48).optional(),
	accentColor: z.string().optional(),
	ctaLabel: z.string().min(1).max(40).optional(),
	ctaUrl: z.string().min(1).max(240).optional(),
	sticky: z.boolean().optional(),
});

async function renderAdmin(
	rc: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const locale = await resolveSandboxUiLocale(rc, ctx);
	const dict = NAV_LITE_MESSAGES[locale] || NAV_LITE_MESSAGES.en;
	const t = (k: NavLiteMsgKey, vars?: Record<string, string | number>) => formatUiTemplate(dict[k] || NAV_LITE_MESSAGES.en[k], vars);
	const [items, style, guideState] = await Promise.all([loadItems(ctx), loadStyle(ctx), loadGuideKitState(ctx)]);

	const embedSnippet = `<script defer src="/_emdash/api/plugins/nav-lite/embed-js"></script>`;
	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/20270102promonav",
		checklist: [
			{ done: items.length > 0, label: t("sec.preset"), detail: `${items.length}` },
			{ done: Boolean(style.brandName), label: "Brand", detail: style.brandName },
		],
		steps: [
			{ title: t("sec.preset"), description: t("btn.saas") },
			{ title: t("sec.embed"), description: embedSnippet },
		],
		faq: [{ q: "MCP Tools", a: "5 AI design MCP tools included (list, replace, upsert, delete, update_nav_style)." }],
		labels: getDefaultGuideKitLabels(locale),
	});

	const cols: TableColumn[] = [
		{ key: "label", label: t("f.label") },
		{ key: "url", label: t("f.url") },
		{ key: "badge", label: t("f.badge"), format: "badge" },
		{ key: "del", label: "🗑", format: "element" },
	];

	const ui: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("sub"), { accessory: buildLocaleSwitcherMenu(locale, "🌐") }),
		blocks.stats([
			{ label: t("sec.items", { count: items.length }), value: items.length },
			{ label: "MCP Tools", value: 5 },
		]),
		...guideBlocks,
		blocks.divider(),
		blocks.header(t("sec.preset")),
		blocks.actions([
			elements.button("load_saas_preset", t("btn.saas"), { style: "primary" }),
			elements.button("load_blog_preset", t("btn.blog")),
		]),
		blocks.divider(),
		blocks.header(t("sec.add")),
		blocks.form({
			blockId: "nav_add_form",
			submit: { label: t("btn.add"), actionId: "add_nav_item" },
			fields: [
				elements.textInput("label", t("f.label"), { placeholder: "Pricing" }),
				elements.textInput("url", t("f.url"), { placeholder: "/#pricing" }),
				elements.textInput("badge", t("f.badge"), { placeholder: "HOT" }),
			],
		}),
		blocks.divider(),
		blocks.header(t("sec.items", { count: items.length })),
		blocks.table({
			blockId: "nav_items_table",
			columns: cols,
			rows: items.map((it) => ({
				id: it.id,
				label: it.label,
				url: it.url,
				badge: it.badge || "—",
				del: elements.button("delete_nav_item", "🗑", { style: "danger", value: it.id }),
			})),
			pageActionId: "nav_items_page",
			emptyText: t("empty"),
		}),
		blocks.divider(),
		blocks.header(t("sec.embed")),
		blocks.code({ code: embedSnippet }),
		blocks.context(`Brand: ${style.brandName} · CTA: ${style.ctaLabel} (${style.ctaUrl})`),
		blocks.divider(),
		blocks.section(t("sec.pro")),
	];

	return toast ? { blocks: ui, toast } : { blocks: ui };
}

const plugin: SandboxedPlugin = {
	routes: {
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_rc, ctx) => {
				const [items, style] = await Promise.all([loadItems(ctx), loadStyle(ctx)]);
				return pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8", "x-content-type-options": "nosniff" },
					body: { kind: "text", value: buildLiteEmbedJs(items, style) },
				});
			},
		}),
		admin: pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const interaction = (rc.input || {}) as BlockInteraction;
				if ((await handleGuideKitAction(interaction, ctx, 2)).handled) return renderAdmin(rc, ctx);

				const locale = await resolveSandboxUiLocale(rc, ctx);
				const dict = NAV_LITE_MESSAGES[locale] || NAV_LITE_MESSAGES.en;
				const t = (k: NavLiteMsgKey, vars?: Record<string, string | number>) => formatUiTemplate(dict[k] || NAV_LITE_MESSAGES.en[k], vars);

				if (interaction.type === "block_action" && (interaction.action_id === "load_saas_preset" || interaction.action_id === "load_blog_preset")) {
					const key = interaction.action_id === "load_saas_preset" ? "saas" : "blog";
					const preset = PRESETS[key];
					await saveItems(ctx, preset.items);
					return renderAdmin(rc, ctx, { message: t("ok.preset", { name: preset.name, count: preset.items.length }), type: "success" });
				}
				if (interaction.type === "form_submit" && interaction.action_id === "add_nav_item") {
					const v = (interaction.values || {}) as Record<string, unknown>;
					const label = String(v.label || "").trim();
					const safeUrl = sanitizeLiteUrl(String(v.url || ""));
					if (!label || !safeUrl) return renderAdmin(rc, ctx, { message: t("err.invalid"), type: "error" });
					const cur = await loadItems(ctx);
					cur.push({
						id: `nav_${Date.now().toString(36)}`,
						label: label.slice(0, 64),
						url: safeUrl,
						badge: String(v.badge || "").trim().slice(0, 16) || undefined,
					});
					await saveItems(ctx, cur);
					return renderAdmin(rc, ctx, { message: t("ok.add", { label }), type: "success" });
				}
				if (interaction.type === "block_action" && interaction.action_id === "delete_nav_item") {
					const id = String(interaction.value || "").trim();
					const cur = await loadItems(ctx);
					await saveItems(ctx, cur.filter((x) => x.id !== id));
					return renderAdmin(rc, ctx, { message: t("ok.del", { id }), type: "info" });
				}
				return renderAdmin(rc, ctx);
			},
		}),
		"mcp-list-items": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_rc, ctx) => ({ ok: true, items: await loadItems(ctx), style: await loadStyle(ctx) }),
		}),
		"mcp-replace-tree": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const parsed = ReplaceTreeSchema.parse(rc.input || {});
				const clean: LiteNavItem[] = [];
				for (let i = 0; i < parsed.items.length; i++) {
					const it = parsed.items[i];
					const safeUrl = sanitizeLiteUrl(it.url);
					if (!safeUrl) return jsonRes(400, { ok: false, error: `Unsafe URL at index ${i}` });
					clean.push({
						id: it.id || `nav_${i + 1}`,
						label: it.label,
						url: safeUrl,
						badge: it.badge,
						openInNewTab: Boolean(it.openInNewTab),
					});
				}
				await saveItems(ctx, clean);
				return { ok: true, savedCount: clean.length, items: clean };
			},
		}),
		"mcp-upsert-item": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const parsed = UpsertItemSchema.parse(rc.input || {});
				const safeUrl = sanitizeLiteUrl(parsed.url);
				if (!safeUrl) return jsonRes(400, { ok: false, error: "Unsafe URL" });
				const cur = await loadItems(ctx);
				const id = parsed.id || `nav_${Date.now().toString(36)}`;
				const rec: LiteNavItem = { id, label: parsed.label, url: safeUrl, badge: parsed.badge, openInNewTab: Boolean(parsed.openInNewTab) };
				const idx = cur.findIndex((x) => x.id === id);
				if (idx >= 0) cur[idx] = rec;
				else cur.push(rec);
				await saveItems(ctx, cur);
				return { ok: true, item: rec };
			},
		}),
		"mcp-delete-item": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const { id } = DeleteItemSchema.parse(rc.input || {});
				const cur = await loadItems(ctx);
				const next = cur.filter((x) => x.id !== id);
				await saveItems(ctx, next);
				return { ok: true, deletedId: id, remainingCount: next.length };
			},
		}),
		"mcp-update-style": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (rc, ctx) => {
				const parsed = StyleSchema.parse(rc.input || {});
				const cur = await loadStyle(ctx);
				const next: LiteNavStyle = {
					brandName: parsed.brandName || cur.brandName,
					accentColor: parsed.accentColor && SAFE_HEX_RE.test(parsed.accentColor) ? parsed.accentColor : cur.accentColor,
					ctaLabel: parsed.ctaLabel || cur.ctaLabel,
					ctaUrl: parsed.ctaUrl ? sanitizeLiteUrl(parsed.ctaUrl) || cur.ctaUrl : cur.ctaUrl,
					sticky: parsed.sticky !== undefined ? parsed.sticky : cur.sticky,
				};
				await ctx.kv.set(KV_STYLE, next);
				return { ok: true, style: next };
			},
		}),
	},
	mcp: {
		tools: {
			list_menu_items: { description: "List all navigation items and current header styling.", route: "mcp-list-items", input: EmptySchema },
			replace_menu_tree: { description: "Declaratively replace all navigation menu items in one AI call.", route: "mcp-replace-tree", input: ReplaceTreeSchema },
			upsert_menu_item: { description: "Add or update a single navigation menu item.", route: "mcp-upsert-item", input: UpsertItemSchema },
			delete_menu_item: { description: "Delete a navigation menu item by ID.", route: "mcp-delete-item", input: DeleteItemSchema, destructive: true },
			update_nav_style: { description: "Update brand name, accent color, sticky mode, and primary CTA button.", route: "mcp-update-style", input: StyleSchema },
		},
	},
};

export default plugin;
