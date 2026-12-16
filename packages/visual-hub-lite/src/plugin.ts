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
import { VISUAL_HUB_LITE_MESSAGES, type VisualHubLiteMsgKey } from "./i18n-messages.js";

const KV_ITEM_PREFIX = "visual:";

export type VisualSection = "infographic" | "comic" | "slide";

export interface VisualPageEntry {
	imageUrl: string;
	caption: string;
}

export interface VisualItemRecord {
	slug: string;
	title: string;
	section: VisualSection;
	summary: string;
	downloadUrl: string;
	pages: VisualPageEntry[];
	updatedAt: string;
}

const VALID_SECTIONS = new Set<VisualSection>(["infographic", "comic", "slide"]);

function normalizeSection(raw: unknown): VisualSection {
	const v = String(raw || "").trim().toLowerCase() as VisualSection;
	return VALID_SECTIONS.has(v) ? v : "slide";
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
	return `visual-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function isSafeHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

function parsePageLines(raw: string): VisualPageEntry[] {
	const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	const out: VisualPageEntry[] = [];
	for (const line of lines) {
		const parts = line.split("|").map((p) => p.trim());
		const url = parts[0] || "";
		if (!isSafeHttpUrl(url)) continue;
		const caption = parts.slice(1).join(" | ").trim();
		out.push({ imageUrl: url, caption });
	}
	return out;
}

async function listVisuals(ctx: PluginContext): Promise<VisualItemRecord[]> {
	const entries = await ctx.kv.list(KV_ITEM_PREFIX);
	const out: VisualItemRecord[] = [];
	for (const e of entries) {
		const v = e.value as VisualItemRecord | null;
		if (v && typeof v.slug === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function getSiteOrigin(ctx: PluginContext): Promise<string> {
	const raw = await ctx.settings.get<string>("siteOrigin").catch(() => "");
	const cleaned = String(raw || "").trim().replace(/\/+$/, "");
	return isSafeHttpUrl(cleaned) ? cleaned : "";
}

function buildEmbedCode(origin: string, slug: string): string {
	const base = isSafeHttpUrl(origin) ? origin : "https://your-site.com";
	const safeSlug = String(slug || "").replace(/[^a-zA-Z0-9_-]/g, "") || "notebooklm-seo-deck";
	return `<div data-emdash-visual="${safeSlug}"></div>\n<script src="${base}/_emdash/api/plugins/visual-hub-lite/embed-js" defer></script>`;
}

const EMBED_SCRIPT_JS = `(function(){function isSafeUrl(u){try{var p=new URL(String(u||''));return p.protocol==='https:'||p.protocol==='http:';}catch(e){return false;}}function mk(t,s,txt){var e=document.createElement(t);if(t==='button')e.type='button';if(s)e.style.cssText=s;if(txt!==undefined)e.textContent=txt;return e;}function mkImg(src,alt,s){var im=mk('img',s);im.referrerPolicy='no-referrer';im.src=src;im.alt=String(alt||'');return im;}function toggleZoom(im){var z=im.dataset.zoomed==='1';im.dataset.zoomed=z?'0':'1';im.style.maxHeight=z?'520px':'none';im.style.cursor=z?'zoom-in':'zoom-out';}document.querySelectorAll('[data-emdash-visual]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=(el.getAttribute('data-emdash-visual')||'').replace(/[^a-zA-Z0-9_-]/g,'');if(!slug)return;fetch('/_emdash/api/plugins/visual-hub-lite/public-visual?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){var v=d&&d.item;var pages=v&&Array.isArray(v.pages)?v.pages.filter(function(p){return p&&isSafeUrl(p.imageUrl);}):[];if(!v||!pages.length){el.textContent='Visual asset not found.';return;}var wrap=mk('section','box-sizing:border-box;width:100%;max-width:920px;margin:16px auto;border-radius:16px;padding:18px;background:#0f172a;color:#f8fafc;border:1px solid #1e293b;font-family:system-ui,-apple-system,sans-serif');var hdr=mk('div','display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px');var badge=v.section==='comic'?'💬 Comic':v.section==='infographic'?'📊 Infographic':'📑 Slide Deck';hdr.appendChild(mk('div','font-weight:800;font-size:17px',badge+' · '+String(v.title||'')));var ctr=mk('div','font-size:12px;color:#94a3b8',pages.length+' page(s)');hdr.appendChild(ctr);wrap.appendChild(hdr);if(v.summary){wrap.appendChild(mk('p','margin:0 0 14px;font-size:13.5px;color:#cbd5e1;line-height:1.55',String(v.summary)));}var stage=mk('div','position:relative;border-radius:12px;overflow:hidden;background:#020617;border:1px solid #334155');if(v.section==='infographic'){pages.forEach(function(p,idx){var fig=mk('figure','margin:0;padding:10px;text-align:center');var alt=String(p.caption||(v.title+' '+(idx+1)));var img=mkImg(p.imageUrl,alt,'max-width:100%;max-height:520px;width:auto;height:auto;border-radius:8px;cursor:zoom-in;display:block;margin:0 auto');img.loading=idx===0?'eager':'lazy';img.addEventListener('click',function(){toggleZoom(img);});fig.appendChild(img);if(p.caption)fig.appendChild(mk('figcaption','margin-top:8px;font-size:12.5px;color:#94a3b8',String(p.caption)));stage.appendChild(fig);});}else if(v.section==='comic'){var mode='strip';var bar=mk('div','display:flex;gap:8px;padding:10px;background:#0f172a;border-bottom:1px solid #1e293b');var bStrip=mk('button','padding:6px 12px;border-radius:8px;border:1px solid #38bdf8;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer','📜 Strip');var bPaged=mk('button','padding:6px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:12px;font-weight:700;cursor:pointer','📖 Paged');var body=mk('div','padding:10px');var ci=0;function drawComic(){body.textContent='';if(mode==='strip'){pages.forEach(function(p,i){var alt=String(p.caption||(v.title+' P.'+(i+1)));var img=mkImg(p.imageUrl,alt,'width:100%;max-width:740px;height:auto;display:block;margin:0 auto 10px;border-radius:8px;cursor:zoom-in');img.addEventListener('click',function(){toggleZoom(img);});body.appendChild(img);});}else{var p=pages[ci]||pages[0];var alt=String(p.caption||v.title||'');var img=mkImg(p.imageUrl,alt,'width:100%;max-width:740px;height:auto;display:block;margin:0 auto;border-radius:8px;cursor:zoom-in');img.addEventListener('click',function(){toggleZoom(img);});body.appendChild(img);var nav=mk('div','display:flex;justify-content:center;align-items:center;gap:12px;margin-top:10px');var prev=mk('button','padding:6px 12px;border-radius:8px;border:none;background:#334155;color:#fff;cursor:pointer','← Prev');var next=mk('button','padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#fff;cursor:pointer','Next →');prev.addEventListener('click',function(){ci=(ci-1+pages.length)%pages.length;drawComic();});next.addEventListener('click',function(){ci=(ci+1)%pages.length;drawComic();});nav.appendChild(prev);nav.appendChild(mk('span','font-size:12.5px;color:#cbd5e1',(ci+1)+' / '+pages.length));nav.appendChild(next);body.appendChild(nav);}}bStrip.addEventListener('click',function(){mode='strip';drawComic();});bPaged.addEventListener('click',function(){mode='paged';drawComic();});bar.appendChild(bStrip);bar.appendChild(bPaged);stage.appendChild(bar);stage.appendChild(body);drawComic();}else{var si=0;var imgBox=mk('div','padding:12px;text-align:center');var simg=mk('img','width:100%;aspect-ratio:16/9;object-fit:contain;border-radius:8px;background:#000;cursor:zoom-in;display:block');simg.referrerPolicy='no-referrer';var scap=mk('div','margin-top:8px;font-size:13px;color:#cbd5e1;min-height:18px');var nav=mk('div','display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#0f172a;border-top:1px solid #1e293b');var bp=mk('button','padding:7px 14px;border-radius:8px;border:none;background:#334155;color:#fff;font-weight:700;cursor:pointer','← Prev');var ind=mk('span','font-size:13px;font-weight:700;color:#7dd3fc','');var bn=mk('button','padding:7px 14px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer','Next →');simg.addEventListener('click',function(){toggleZoom(simg);});function drawSlide(){var p=pages[si]||pages[0];simg.src=p.imageUrl;simg.alt=String(p.caption||v.title||'');scap.textContent=String(p.caption||'');ind.textContent=(si+1)+' / '+pages.length;}bp.addEventListener('click',function(){si=(si-1+pages.length)%pages.length;drawSlide();});bn.addEventListener('click',function(){si=(si+1)%pages.length;drawSlide();});imgBox.appendChild(simg);imgBox.appendChild(scap);nav.appendChild(bp);nav.appendChild(ind);nav.appendChild(bn);stage.appendChild(imgBox);stage.appendChild(nav);drawSlide();}wrap.appendChild(stage);if(isSafeUrl(v.downloadUrl)){var foot=mk('div','display:flex;justify-content:flex-start;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px');var dl=mk('a','padding:8px 14px;border-radius:8px;background:#059669;color:#fff;font-size:13px;font-weight:700;text-decoration:none','⬇️ Download Full File');dl.href=v.downloadUrl;dl.target='_blank';dl.rel='noopener noreferrer';foot.appendChild(dl);wrap.appendChild(foot);}el.textContent='';el.appendChild(wrap);}).catch(function(){el.textContent='Unable to load visual asset.';});});})();`;

function buildSlidePreset(origin: string): VisualItemRecord {
	const base = isSafeHttpUrl(origin) ? origin : "https://example.com";
	return {
		slug: "notebooklm-seo-deck",
		title: "NotebookLM Slide Deck: 2026 Visual SEO Workflow",
		section: "slide",
		summary: "Interactive 16:9 slide deck demonstrating how visual summaries turn into structured search traffic.",
		downloadUrl: "",
		pages: [
			{
				imageUrl: `${base}/media/slide-1.webp`,
				caption: "Slide 1: Why Visual Knowledge Hubs Win Search & Discover",
			},
			{
				imageUrl: `${base}/media/slide-2.webp`,
				caption: "Slide 2: Turning Slide Decks into Structured Text + Lead Magnets",
			},
		],
		updatedAt: new Date().toISOString(),
	};
}

function buildComicPreset(origin: string): VisualItemRecord {
	const base = isSafeHttpUrl(origin) ? origin : "https://example.com";
	return {
		slug: "ai-meeting-comic",
		title: "Knowledge Comic: AI Meeting Assistant Playbook",
		section: "comic",
		summary: "Read in vertical strip or single-page comic mode with click-to-zoom HD panels.",
		downloadUrl: "",
		pages: [
			{
				imageUrl: `${base}/media/comic-1.webp`,
				caption: "Panel 1: Capturing every action item without manual notes",
			},
			{
				imageUrl: `${base}/media/comic-2.webp`,
				caption: "Panel 2: Publishing structured takeaways straight to your site",
			},
		],
		updatedAt: new Date().toISOString(),
	};
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, items, origin] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listVisuals(ctx),
		getSiteOrigin(ctx),
	]);
	const dict = VISUAL_HUB_LITE_MESSAGES[locale] || VISUAL_HUB_LITE_MESSAGES.en;
	const t = (key: VisualHubLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || VISUAL_HUB_LITE_MESSAGES.en[key], vars);

	const totalPages = items.reduce((sum, it) => sum + (Array.isArray(it.pages) ? it.pages.length : 0), 0);
	const latestSlug = items[0]?.slug || "notebooklm-seo-deck";

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-visual-hub-lite",
		checklist: [
			{ done: Boolean(origin), label: "Site Origin", detail: origin || "Set Public Site Origin in Settings" },
			{ done: items.length > 0, label: t("kpi.items"), detail: `${items.length} asset(s)` },
			{ done: totalPages > 0, label: t("kpi.pages"), detail: `${totalPages} page(s)` },
		],
		steps: [
			{ title: "Step 1", description: t("guide.step1") },
			{ title: "Step 2", description: t("guide.step2") },
			{ title: "Step 3", description: t("guide.step3") },
		],
		faq: [
			{
				q: "Does Visual Hub Lite require any external network permissions?",
				a: "No. It runs with zero capabilities and zero allowedHosts, storing all visual metadata privately in EmDash Sandbox KV.",
			},
			{
				q: "How do I upgrade to automatic 60MB PDF splitting, Vision AI SEO writing & Email Lead Gate?",
				a: "Explore FastBlog Pro Visual Superman (fastblog.cc/plugins) for browser PDF-to-WebP compression (85% R2 savings), Vision AI E-E-A-T article publishing, 8-locale translation, and Newsletter Superman lead capture.",
			},
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const columns: TableColumn[] = [
		{ key: "slug", label: t("table.colSlug") },
		{ key: "title", label: t("table.colTitle") },
		{ key: "section", label: t("table.colSection"), format: "badge" },
		{ key: "pages", label: t("table.colPages"), format: "badge" },
		{ key: "deleteBtn", label: t("delete.btn"), format: "element" },
	];

	const rows = items.map((it) => ({
		id: it.slug,
		slug: it.slug,
		title: it.title,
		section: it.section,
		pages: `${it.pages.length}`,
		deleteBtn: elements.button("delete_visual", t("delete.btn"), { style: "danger", value: it.slug }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("kpi.items"), value: items.length },
			{ label: t("kpi.pages"), value: totalPages },
			{ label: t("kpi.mode"), value: "3 Viewers" },
		]),
		...guideBlocks,
		blocks.header(t("embed.heading")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(origin, latestSlug) }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_slide_preset", t("preset.slide"), { style: "primary" }),
			elements.button("load_comic_preset", t("preset.comic")),
		]),
		blocks.header(t("form.heading")),
		blocks.form({
			blockId: "visual_form",
			submit: { label: t("form.submit"), actionId: "save_visual" },
			fields: [
				elements.textInput("title", t("form.title"), { placeholder: "2026 AI Workflow Slide Deck" }),
				elements.textInput("section", t("form.section"), { placeholder: "slide" }),
				elements.textInput("summary", t("form.summary"), { placeholder: "Interactive slide deck with key takeaways." }),
				elements.textInput("downloadUrl", t("form.downloadUrl"), { placeholder: "https://example.com/deck.pdf" }),
				elements.textInput("pagesText", t("form.pages"), {
					placeholder: "https://example.com/slide-1.webp | Slide 1: Overview\nhttps://example.com/slide-2.webp | Slide 2: Architecture",
					multiline: true,
				}),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.heading")),
		blocks.table({
			blockId: "visuals_table",
			columns,
			rows,
			pageActionId: "visuals_page",
			emptyText: t("table.empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertVisualSchema = z.object({
	slug: z.string().max(64).optional(),
	title: z.string().min(1).max(200),
	section: z.enum(["infographic", "comic", "slide"]).default("slide"),
	summary: z.string().max(1000).default(""),
	downloadUrl: z.string().url().refine(isSafeHttpUrl, "Must be http(s) URL").optional(),
	pages: z
		.array(
			z.object({
				imageUrl: z.string().url().refine(isSafeHttpUrl, "Must be http(s) URL"),
				caption: z.string().max(500).default(""),
			}),
		)
		.min(1)
		.max(100),
});
const SlugSchema = z.object({ slug: z.string().min(1).max(64) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-visual": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (routeCtx, ctx) => {
				let slug = "";
				try {
					slug = (new URL(routeCtx.request.url).searchParams.get("slug") || "").replace(/[^a-zA-Z0-9_-]/g, "");
				} catch {
					// ignore
				}
				const item = slug ? await ctx.kv.get<VisualItemRecord>(`${KV_ITEM_PREFIX}${slug}`) : null;
				return { item: item || null };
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
				const dict = VISUAL_HUB_LITE_MESSAGES[locale] || VISUAL_HUB_LITE_MESSAGES.en;
				const t = (key: VisualHubLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || VISUAL_HUB_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "block_action" && interaction.action_id === "load_slide_preset") {
					const origin = await getSiteOrigin(ctx);
					const rec = buildSlidePreset(origin);
					await ctx.kv.set(`${KV_ITEM_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "load_comic_preset") {
					const origin = await getSiteOrigin(ctx);
					const rec = buildComicPreset(origin);
					await ctx.kv.set(`${KV_ITEM_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_visual") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim().slice(0, 200);
					const pages = parsePageLines(String(vals.pagesText || "")).slice(0, 100);
					if (!title || pages.length === 0) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const rawDl = String(vals.downloadUrl || "").trim();
					const downloadUrl = isSafeHttpUrl(rawDl) ? rawDl : "";
					const slug = makeSlug(title);
					const rec: VisualItemRecord = {
						slug,
						title,
						section: normalizeSection(vals.section),
						summary: String(vals.summary || "").trim().slice(0, 1000),
						downloadUrl,
						pages,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_ITEM_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title, count: pages.length }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_visual") {
					const slug = String(interaction.value || "").replace(/[^a-zA-Z0-9_-]/g, "");
					if (slug) {
						await ctx.kv.delete(`${KV_ITEM_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-visuals": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ items: await listVisuals(ctx) }),
		}),
		"mcp-upsert-visual": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertVisualSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: VisualItemRecord = {
					slug,
					title: parsed.title,
					section: parsed.section,
					summary: parsed.summary,
					downloadUrl: parsed.downloadUrl || "",
					pages: parsed.pages.map((p) => ({ imageUrl: p.imageUrl, caption: p.caption || "" })),
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_ITEM_PREFIX}${slug}`, rec);
				return { ok: true, item: rec };
			},
		}),
		"mcp-delete-visual": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug: rawSlug } = SlugSchema.parse(routeCtx.input || {});
				const slug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, "");
				if (slug) await ctx.kv.delete(`${KV_ITEM_PREFIX}${slug}`);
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
			list_visuals: {
				description: "List all infographics, comics, and slide decks stored in Visual Hub Lite.",
				route: "mcp-list-visuals",
				input: EmptySchema,
			},
			upsert_visual: {
				description: "Create or update an infographic, knowledge comic, or slide deck with page image URLs.",
				route: "mcp-upsert-visual",
				input: UpsertVisualSchema,
			},
			delete_visual: {
				description: "Delete a visual asset by slug.",
				route: "mcp-delete-visual",
				input: SlugSchema,
				destructive: true,
			},
			get_embed_code: {
				description: "Get the 1-line responsive interactive viewer HTML embed snippet for a visual slug.",
				route: "mcp-get-embed",
				input: SlugSchema,
			},
		},
	},
};

export default plugin;
