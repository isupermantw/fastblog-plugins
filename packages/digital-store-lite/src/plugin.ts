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
import { DIGITAL_STORE_LITE_MESSAGES, type DigitalStoreLiteMsgKey } from "./i18n-messages.js";

const KV_PRODUCT_PREFIX = "prod:";

export interface DigitalProductRecord {
	slug: string;
	title: string;
	price: number;
	currency: string;
	checkoutUrl: string;
	coverUrl: string;
	description: string;
	ctaLabel: string;
	updatedAt: string;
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
	return `item-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function isHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

async function listProducts(ctx: PluginContext): Promise<DigitalProductRecord[]> {
	const entries = await ctx.kv.list(KV_PRODUCT_PREFIX);
	const out: DigitalProductRecord[] = [];
	for (const e of entries) {
		const v = e.value as DigitalProductRecord | null;
		if (v && typeof v.slug === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function loadSettings(ctx: PluginContext) {
	const [currency, origin] = await Promise.all([
		ctx.settings.get<string>("defaultCurrency").catch(() => "USD"),
		ctx.settings.get<string>("siteOrigin").catch(() => ""),
	]);
	return {
		defaultCurrency: String(currency || "USD").trim() || "USD",
		siteOrigin: String(origin || "").trim().replace(/\/+$/, ""),
	};
}

function buildEmbedCode(origin: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-store="default"></div>\n<script src="${base}/_emdash/api/plugins/digital-store-lite/embed-js" defer></script>`;
}

function buildEmbedScript(products: DigitalProductRecord[]): string {
	const data = JSON.stringify(products);
	return `(function(){var items=${data};document.querySelectorAll('[data-emdash-store]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';if(!items.length){el.textContent='No products available.';return;}var grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px;font-family:system-ui,sans-serif';items.forEach(function(p){var c=document.createElement('div');c.style.cssText='border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column';if(p.coverUrl){var img=document.createElement('img');img.src=p.coverUrl;img.alt=p.title;img.loading='lazy';img.style.cssText='width:100%;aspect-ratio:16/9;object-fit:cover';c.appendChild(img);}var b=document.createElement('div');b.style.cssText='padding:16px;flex:1;display:flex;flex-direction:column;gap:8px';var h=document.createElement('h3');h.textContent=p.title;h.style.cssText='margin:0;font-size:17px';var pr=document.createElement('div');pr.textContent=p.currency+' '+p.price;pr.style.cssText='font-weight:700;color:#0f172a;font-size:16px';var d=document.createElement('p');d.textContent=p.description||'';d.style.cssText='margin:0;font-size:13px;color:#475569;flex:1';var a=document.createElement('a');a.href=p.checkoutUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent=p.ctaLabel||'Buy Now';a.style.cssText='display:inline-block;text-align:center;padding:10px 14px;border-radius:8px;background:#0f172a;color:#fff;font-weight:600;text-decoration:none';b.appendChild(h);b.appendChild(pr);b.appendChild(d);b.appendChild(a);c.appendChild(b);grid.appendChild(c);});el.appendChild(grid);});})();`;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, products, settings] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listProducts(ctx),
		loadSettings(ctx),
	]);
	const dict = DIGITAL_STORE_LITE_MESSAGES[locale] || DIGITAL_STORE_LITE_MESSAGES.en;
	const t = (key: DigitalStoreLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || DIGITAL_STORE_LITE_MESSAGES.en[key], vars);

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-digital-store-lite",
		checklist: [
			{ done: Boolean(settings.siteOrigin), label: "Site Origin", detail: settings.siteOrigin || "Set Public Site Origin in Settings" },
			{ done: products.length > 0, label: t("stats.products"), detail: `${products.length} product(s)` },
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
		{ key: "price", label: t("col.price"), format: "badge" },
		{ key: "host", label: t("col.link") },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = products.map((p) => {
		let host = "-";
		try {
			host = new URL(p.checkoutUrl).hostname;
		} catch {
			// ignore
		}
		return {
			id: p.slug,
			title: `${p.title} (${p.slug})`,
			price: `${p.currency} ${p.price}`,
			host,
			deleteBtn: elements.button("delete_product", t("btn.delete"), { style: "danger", value: p.slug }),
		};
	});

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.products"), value: products.length },
			{ label: t("stats.active"), value: products.length },
		]),
		...guideBlocks,
		blocks.header(t("embed.header")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(settings.siteOrigin) }),
		blocks.divider(),
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "product_form",
			submit: { label: t("form.submit"), actionId: "save_product" },
			fields: [
				elements.textInput("title", t("field.title"), { placeholder: t("field.titlePh") }),
				elements.numberInput("price", t("field.price"), { initialValue: 29, min: 0, max: 1000000 }),
				elements.select("currency", t("field.currency"), [
					{ value: "USD", label: "USD" },
					{ value: "TWD", label: "TWD" },
					{ value: "EUR", label: "EUR" },
					{ value: "JPY", label: "JPY" },
				], { initialValue: settings.defaultCurrency }),
				elements.textInput("checkoutUrl", t("field.checkoutUrl"), { placeholder: t("field.checkoutUrlPh") }),
				elements.textInput("coverUrl", t("field.coverUrl"), { placeholder: "https://..." }),
				elements.textInput("description", t("field.desc"), { placeholder: t("field.descPh"), multiline: true }),
				elements.textInput("ctaLabel", t("field.cta"), { placeholder: t("field.ctaPh") }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "products_table",
			columns,
			rows,
			pageActionId: "products_page",
			emptyText: t("empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertProductSchema = z.object({
	slug: z.string().optional(),
	title: z.string().min(1),
	price: z.number().min(0),
	currency: z.string().default("USD"),
	checkoutUrl: z.string().url(),
	coverUrl: z.string().default(""),
	description: z.string().default(""),
	ctaLabel: z.string().default("Buy Now"),
});
const DeleteProductSchema = z.object({ slug: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-catalog": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => ({ products: await listProducts(ctx) }),
		}),
		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (_routeCtx, ctx) => {
				const products = await listProducts(ctx);
				return pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8" },
					body: { kind: "text", value: buildEmbedScript(products) },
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
				const dict = DIGITAL_STORE_LITE_MESSAGES[locale] || DIGITAL_STORE_LITE_MESSAGES.en;
				const t = (key: DigitalStoreLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || DIGITAL_STORE_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "save_product") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					const checkoutUrl = String(vals.checkoutUrl || "").trim();
					if (!title || !isHttpUrl(checkoutUrl)) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const slug = makeSlug(title);
					const coverRaw = String(vals.coverUrl || "").trim();
					const rec: DigitalProductRecord = {
						slug,
						title,
						price: Math.max(0, Number(vals.price) || 0),
						currency: String(vals.currency || "USD").trim() || "USD",
						checkoutUrl,
						coverUrl: isHttpUrl(coverRaw) ? coverRaw : "",
						description: String(vals.description || "").trim(),
						ctaLabel: String(vals.ctaLabel || "Buy Now").trim() || "Buy Now",
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_PRODUCT_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_product") {
					const slug = String(interaction.value || "").trim();
					if (slug) {
						await ctx.kv.delete(`${KV_PRODUCT_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-products": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ products: await listProducts(ctx) }),
		}),
		"mcp-upsert-product": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertProductSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: DigitalProductRecord = { ...parsed, slug, updatedAt: new Date().toISOString() };
				await ctx.kv.set(`${KV_PRODUCT_PREFIX}${slug}`, rec);
				return { ok: true, product: rec };
			},
		}),
		"mcp-delete-product": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = DeleteProductSchema.parse(routeCtx.input || {});
				await ctx.kv.delete(`${KV_PRODUCT_PREFIX}${slug}`);
				return { ok: true, deletedSlug: slug };
			},
		}),
		"mcp-get-embed": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const settings = await loadSettings(ctx);
				return { embedHtml: buildEmbedCode(settings.siteOrigin) };
			},
		}),
	},
	mcp: {
		tools: {
			list_products: {
				description: "List all digital products in Digital Store Lite.",
				route: "mcp-list-products",
				input: EmptySchema,
			},
			upsert_product: {
				description: "Create or update a digital product with price and checkout URL.",
				route: "mcp-upsert-product",
				input: UpsertProductSchema,
			},
			delete_product: {
				description: "Delete a digital product by slug.",
				route: "mcp-delete-product",
				input: DeleteProductSchema,
			},
			get_embed_code: {
				description: "Get the 1-line HTML storefront embed snippet.",
				route: "mcp-get-embed",
				input: EmptySchema,
			},
		},
	},
};

export default plugin;
