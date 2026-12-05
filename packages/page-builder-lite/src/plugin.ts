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
import { PAGE_BUILDER_LITE_MESSAGES, type PageBuilderLiteMsgKey } from "./i18n-messages.js";

const KV_PAGE_PREFIX = "page:";

export type PageTheme = "ocean" | "emerald" | "obsidian" | "ivory";

export interface PageFeatureCard {
	id: string;
	title: string;
	description: string;
}

export interface LandingPageRecord {
	slug: string;
	title: string;
	subtitle: string;
	ctaLabel: string;
	ctaUrl: string;
	theme: PageTheme;
	cards: PageFeatureCard[];
	updatedAt: string;
}

const VALID_THEMES = new Set<PageTheme>(["ocean", "emerald", "obsidian", "ivory"]);

function normalizeTheme(raw: unknown): PageTheme {
	const v = String(raw || "").trim().toLowerCase() as PageTheme;
	return VALID_THEMES.has(v) ? v : "ocean";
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
	return `page-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function isSafeHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

function parseCardLines(raw: string): PageFeatureCard[] {
	const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	const out: PageFeatureCard[] = [];
	for (let i = 0; i < lines.length; i++) {
		const parts = lines[i]!.split("|").map((p) => p.trim());
		if (parts.length < 2) continue;
		const title = parts[0]!;
		const description = parts.slice(1).join(" | ").trim();
		if (title && description) {
			out.push({ id: `c-${i + 1}`, title, description });
		}
	}
	return out;
}

async function listPages(ctx: PluginContext): Promise<LandingPageRecord[]> {
	const entries = await ctx.kv.list(KV_PAGE_PREFIX);
	const out: LandingPageRecord[] = [];
	for (const e of entries) {
		const v = e.value as LandingPageRecord | null;
		if (v && typeof v.slug === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function getSiteOrigin(ctx: PluginContext): Promise<string> {
	const raw = await ctx.settings.get<string>("siteOrigin").catch(() => "");
	return String(raw || "").trim().replace(/\/+$/, "");
}

function buildEmbedCode(origin: string, slug: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-page="${slug || "pro-launch-sales"}"></div>\n<script src="${base}/_emdash/api/plugins/page-builder-lite/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	return `(function(){var T={ocean:{bg:'linear-gradient(135deg,#0f172a 0%,#1d4ed8 55%,#0ea5e9 100%)',fg:'#f8fafc',sub:'#dbeafe',cardBg:'rgba(15,23,42,0.55)',cardBd:'rgba(148,163,184,0.28)',btnBg:'#38bdf8',btnFg:'#082f49'},emerald:{bg:'linear-gradient(135deg,#052e16 0%,#047857 55%,#10b981 100%)',fg:'#ecfdf5',sub:'#d1fae5',cardBg:'rgba(6,78,59,0.55)',cardBd:'rgba(110,231,183,0.3)',btnBg:'#34d399',btnFg:'#022c22'},obsidian:{bg:'linear-gradient(135deg,#09090b 0%,#18181b 60%,#312e81 100%)',fg:'#fafafa',sub:'#d4d4d8',cardBg:'rgba(24,24,27,0.75)',cardBd:'rgba(161,161,170,0.25)',btnBg:'#f4f4f5',btnFg:'#09090b'},ivory:{bg:'linear-gradient(135deg,#ffffff 0%,#f8fafc 60%,#eef2ff 100%)',fg:'#0f172a',sub:'#475569',cardBg:'#ffffff',cardBd:'#e2e8f0',btnBg:'#2563eb',btnFg:'#ffffff'}};document.querySelectorAll('[data-emdash-page]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=el.getAttribute('data-emdash-page')||'';if(!slug)return;fetch(${JSON.stringify(origin)}+'/_emdash/api/plugins/page-builder-lite/public-page?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){var p=d&&d.page;if(!p){el.textContent='Landing page not found.';return;}var th=T[p.theme]||T.ocean;var wrap=document.createElement('section');wrap.style.cssText='box-sizing:border-box;width:100%;max-width:100%;overflow-x:hidden;border-radius:18px;padding:clamp(24px,5vw,52px) clamp(16px,4vw,40px);font-family:system-ui,-apple-system,sans-serif;background:'+th.bg+';color:'+th.fg+';box-shadow:0 20px 45px rgba(15,23,42,0.18)';var hero=document.createElement('div');hero.style.cssText='max-width:760px;margin:0 auto 28px;text-align:center';var h1=document.createElement('h2');h1.textContent=p.title||'';h1.style.cssText='margin:0 0 12px;font-size:clamp(24px,4.5vw,40px);line-height:1.18;font-weight:800;letter-spacing:-0.02em;word-break:break-word';hero.appendChild(h1);if(p.subtitle){var sub=document.createElement('p');sub.textContent=p.subtitle;sub.style.cssText='margin:0 0 22px;font-size:clamp(15px,2.2vw,18px);line-height:1.6;color:'+th.sub;hero.appendChild(sub);}if(p.ctaLabel&&p.ctaUrl&&/^https?:\\/\\//i.test(p.ctaUrl)){var a=document.createElement('a');a.textContent=p.ctaLabel;a.href=p.ctaUrl;a.target='_blank';a.rel='noopener noreferrer';a.style.cssText='display:inline-block;padding:12px 26px;border-radius:999px;font-weight:700;font-size:15px;text-decoration:none;background:'+th.btnBg+';color:'+th.btnFg+';box-shadow:0 8px 20px rgba(0,0,0,0.18)';hero.appendChild(a);}wrap.appendChild(hero);if(Array.isArray(p.cards)&&p.cards.length){var grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:14px;max-width:980px;margin:0 auto';p.cards.forEach(function(c){var card=document.createElement('div');card.style.cssText='box-sizing:border-box;padding:18px;border-radius:14px;background:'+th.cardBg+';border:1px solid '+th.cardBd;var ct=document.createElement('div');ct.textContent=c.title||'';ct.style.cssText='font-weight:700;font-size:16px;margin-bottom:6px';var cd=document.createElement('div');cd.textContent=c.description||'';cd.style.cssText='font-size:14px;line-height:1.55;color:'+th.sub;card.appendChild(ct);card.appendChild(cd);grid.appendChild(card);});wrap.appendChild(grid);}el.innerHTML='';el.appendChild(wrap);}).catch(function(){el.textContent='Unable to load landing page.';});});})();`;
}

function buildSalesPreset(): LandingPageRecord {
	return {
		slug: "pro-launch-sales",
		title: "Launch High-Converting Landing Pages in 60 Seconds",
		subtitle: "Edge-native, zero-bloat landing pages engineered for 375px mobile perfection and instant Cloudflare delivery.",
		ctaLabel: "Get Instant Access →",
		ctaUrl: "https://fastblog.cc/shop",
		theme: "ocean",
		cards: [
			{ id: "c-1", title: "⚡ Zero-CLS Edge Speed", description: "Renders in milliseconds with zero external stylesheet bloat or layout shifts." },
			{ id: "c-2", title: "📱 375px Mobile-First Grid", description: "Auto-fit responsive cards guarantee zero horizontal overflow on every phone." },
			{ id: "c-3", title: "🤖 4 Native MCP Tools", description: "Let Claude or AI agents create, update, and embed landing pages automatically." },
		],
		updatedAt: new Date().toISOString(),
	};
}

function buildLeadPreset(): LandingPageRecord {
	return {
		slug: "free-playbook-lead",
		title: "Download the 2026 EmDash Growth Playbook",
		subtitle: "Discover the exact 5-step funnel architecture used by high-growth independent creators on Cloudflare Edge.",
		ctaLabel: "Send Me the Free Playbook",
		ctaUrl: "https://fastblog.cc/plugins",
		theme: "emerald",
		cards: [
			{ id: "c-1", title: "📘 42-Page Actionable Blueprint", description: "Step-by-step checklists covering SEO, newsletter funnels, and digital product launches." },
			{ id: "c-2", title: "🎯 Proven Copywriting Formulas", description: "High-converting Hero, Proof, and CTA headline templates ready to copy." },
			{ id: "c-3", title: "🔒 100% Privacy-First", description: "Zero third-party trackers, zero external permissions, pure EmDash Sandbox KV." },
		],
		updatedAt: new Date().toISOString(),
	};
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, pages, origin] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listPages(ctx),
		getSiteOrigin(ctx),
	]);
	const dict = PAGE_BUILDER_LITE_MESSAGES[locale] || PAGE_BUILDER_LITE_MESSAGES.en;
	const t = (key: PageBuilderLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || PAGE_BUILDER_LITE_MESSAGES.en[key], vars);

	const totalCards = pages.reduce((sum, p) => sum + (Array.isArray(p.cards) ? p.cards.length : 0), 0);
	const latestSlug = pages[0]?.slug || "pro-launch-sales";

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-page-builder-lite",
		checklist: [
			{ done: Boolean(origin), label: "Site Origin", detail: origin || "Set Public Site Origin in Settings" },
			{ done: pages.length > 0, label: t("kpi.pages"), detail: `${pages.length} page(s)` },
			{ done: totalCards > 0, label: t("kpi.sections"), detail: `${totalCards} card(s)` },
		],
		steps: [
			{ title: "Step 1", description: t("guide.step1") },
			{ title: "Step 2", description: t("guide.step2") },
			{ title: "Step 3", description: t("guide.step3") },
		],
		faq: [
			{
				q: "Does Page Builder Lite require any external network permissions?",
				a: "No. It runs with zero capabilities and zero allowedHosts, storing all pages privately in EmDash Sandbox KV.",
			},
			{
				q: "How do I upgrade to the visual drag-and-drop AI Page Builder?",
				a: "Explore FastBlog Pro (fastblog.cc/plugins) for 12-block visual editing, AI Page Architect, AI image generation, and 8-locale page translation.",
			},
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const columns: TableColumn[] = [
		{ key: "slug", label: t("table.colSlug") },
		{ key: "title", label: t("table.colTitle") },
		{ key: "cards", label: t("table.colBlocks"), format: "badge" },
		{ key: "theme", label: t("table.colTheme"), format: "badge" },
		{ key: "deleteBtn", label: t("delete.btn"), format: "element" },
	];

	const rows = pages.map((p) => ({
		id: p.slug,
		slug: p.slug,
		title: p.title,
		cards: `${p.cards.length}`,
		theme: p.theme,
		deleteBtn: elements.button("delete_page", t("delete.btn"), { style: "danger", value: p.slug }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("kpi.pages"), value: pages.length },
			{ label: t("kpi.sections"), value: totalCards },
			{ label: t("kpi.theme"), value: "375px Edge" },
		]),
		...guideBlocks,
		blocks.header(t("embed.heading")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(origin, latestSlug) }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_sales_preset", t("preset.sales"), { style: "primary" }),
			elements.button("load_lead_preset", t("preset.lead")),
		]),
		blocks.header(t("form.heading")),
		blocks.form({
			blockId: "page_form",
			submit: { label: t("form.submit"), actionId: "save_page" },
			fields: [
				elements.textInput("title", t("form.title"), { placeholder: "Launch Your Digital Product in 60s" }),
				elements.textInput("subtitle", t("form.subtitle"), { placeholder: "Edge-native landing pages built for conversion." }),
				elements.textInput("ctaLabel", t("form.ctaLabel"), { placeholder: "Get Started Now →" }),
				elements.textInput("ctaUrl", t("form.ctaUrl"), { placeholder: "https://example.com/checkout" }),
				elements.textInput("theme", t("form.theme"), { placeholder: "ocean" }),
				elements.textInput("cardsText", t("form.blocks"), {
					placeholder: "Zero-CLS Speed | Instant global edge rendering\nMobile First | 375px zero horizontal overflow",
					multiline: true,
				}),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.heading")),
		blocks.table({
			blockId: "pages_table",
			columns,
			rows,
			pageActionId: "pages_page",
			emptyText: t("table.empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertPageSchema = z.object({
	slug: z.string().optional(),
	title: z.string().min(1),
	subtitle: z.string().default(""),
	ctaLabel: z.string().default("Learn More"),
	ctaUrl: z.string().url().optional(),
	theme: z.enum(["ocean", "emerald", "obsidian", "ivory"]).default("ocean"),
	cards: z
		.array(
			z.object({
				id: z.string().optional(),
				title: z.string().min(1),
				description: z.string().min(1),
			}),
		)
		.min(1),
});
const SlugSchema = z.object({ slug: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-page": pluginRoute({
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
				const page = slug ? await ctx.kv.get<LandingPageRecord>(`${KV_PAGE_PREFIX}${slug}`) : null;
				return { page: page || null };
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
				const dict = PAGE_BUILDER_LITE_MESSAGES[locale] || PAGE_BUILDER_LITE_MESSAGES.en;
				const t = (key: PageBuilderLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || PAGE_BUILDER_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "block_action" && interaction.action_id === "load_sales_preset") {
					const rec = buildSalesPreset();
					await ctx.kv.set(`${KV_PAGE_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "load_lead_preset") {
					const rec = buildLeadPreset();
					await ctx.kv.set(`${KV_PAGE_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_page") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					const cards = parseCardLines(String(vals.cardsText || ""));
					if (!title || cards.length === 0) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const rawUrl = String(vals.ctaUrl || "").trim();
					const ctaUrl = isSafeHttpUrl(rawUrl) ? rawUrl : "";
					const slug = makeSlug(title);
					const rec: LandingPageRecord = {
						slug,
						title,
						subtitle: String(vals.subtitle || "").trim(),
						ctaLabel: String(vals.ctaLabel || "").trim() || "Learn More",
						ctaUrl,
						theme: normalizeTheme(vals.theme),
						cards,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_PAGE_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title, count: cards.length }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_page") {
					const slug = String(interaction.value || "").trim();
					if (slug) {
						await ctx.kv.delete(`${KV_PAGE_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-pages": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ pages: await listPages(ctx) }),
		}),
		"mcp-upsert-page": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertPageSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: LandingPageRecord = {
					slug,
					title: parsed.title,
					subtitle: parsed.subtitle,
					ctaLabel: parsed.ctaLabel,
					ctaUrl: parsed.ctaUrl || "",
					theme: parsed.theme,
					cards: parsed.cards.map((c, idx) => ({
						id: c.id || `c-${idx + 1}`,
						title: c.title,
						description: c.description,
					})),
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_PAGE_PREFIX}${slug}`, rec);
				return { ok: true, page: rec };
			},
		}),
		"mcp-delete-page": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				await ctx.kv.delete(`${KV_PAGE_PREFIX}${slug}`);
				return { ok: true, deletedSlug: slug };
			},
		}),
		"mcp-get-embed": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				const origin = await getSiteOrigin(ctx);
				return { embedHtml: buildEmbedCode(origin, slug) };
			},
		}),
	},
	mcp: {
		tools: {
			list_pages: {
				description: "List all landing pages in Page Builder Lite.",
				route: "mcp-list-pages",
				input: EmptySchema,
			},
			upsert_page: {
				description: "Create or update a responsive landing page with gradient theme and feature cards.",
				route: "mcp-upsert-page",
				input: UpsertPageSchema,
			},
			delete_page: {
				description: "Delete a landing page by slug.",
				route: "mcp-delete-page",
				input: SlugSchema,
			},
			get_embed_code: {
				description: "Get the 1-line responsive HTML embed snippet for a landing page slug.",
				route: "mcp-get-embed",
				input: SlugSchema,
			},
		},
	},
};

export default plugin;
