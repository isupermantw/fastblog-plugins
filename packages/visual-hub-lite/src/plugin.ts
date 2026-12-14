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
	return String(raw || "").trim().replace(/\/+$/, "");
}

function buildEmbedCode(origin: string, slug: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-visual="${slug || "notebooklm-seo-deck"}"></div>\n<script src="${base}/_emdash/api/plugins/visual-hub-lite/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	return `(function(){var B=${JSON.stringify(origin)};function mk(t,s,txt){var e=document.createElement(t);if(s)e.style.cssText=s;if(txt!==undefined)e.textContent=txt;return e;}function openLb(src,alt){var ov=mk('div','position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,0.92);display:flex;align-items:center;justify-content:center;padding:20px;cursor:zoom-out');var im=mk('img','max-width:95vw;max-height:92vh;border-radius:10px;box-shadow:0 20px 50px rgba(0,0,0,0.5)');im.src=src;im.alt=alt||'';ov.appendChild(im);ov.onclick=function(){ov.remove();};document.body.appendChild(ov);}document.querySelectorAll('[data-emdash-visual]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=el.getAttribute('data-emdash-visual')||'';if(!slug)return;fetch(B+'/_emdash/api/plugins/visual-hub-lite/public-visual?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){var v=d&&d.item;if(!v||!Array.isArray(v.pages)||!v.pages.length){el.textContent='Visual asset not found.';return;}var wrap=mk('section','box-sizing:border-box;width:100%;max-width:920px;margin:16px auto;border-radius:16px;padding:18px;background:#0f172a;color:#f8fafc;border:1px solid #1e293b;font-family:system-ui,-apple-system,sans-serif');var hdr=mk('div','display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px');var badge=v.section==='comic'?'💬 Comic':v.section==='infographic'?'📊 Infographic':'📑 Slide Deck';hdr.appendChild(mk('div','font-weight:800;font-size:17px',badge+' · '+(v.title||'')));var ctr=mk('div','font-size:12px;color:#94a3b8',v.pages.length+' page(s)');hdr.appendChild(ctr);wrap.appendChild(hdr);if(v.summary){wrap.appendChild(mk('p','margin:0 0 14px;font-size:13.5px;color:#cbd5e1;line-height:1.55',v.summary));}var stage=mk('div','position:relative;border-radius:12px;overflow:hidden;background:#020617;border:1px solid #334155');if(v.section==='infographic'){v.pages.forEach(function(p,idx){var fig=mk('figure','margin:0;padding:10px;text-align:center');var img=mk('img','max-width:100%;height:auto;border-radius:8px;cursor:zoom-in;display:block;margin:0 auto');img.src=p.imageUrl;img.alt=p.caption||(v.title+' '+(idx+1));img.loading=idx===0?'eager':'lazy';img.onclick=function(){openLb(p.imageUrl,img.alt);};fig.appendChild(img);if(p.caption)fig.appendChild(mk('figcaption','margin-top:8px;font-size:12.5px;color:#94a3b8',p.caption));stage.appendChild(fig);});}else if(v.section==='comic'){var mode='strip';var bar=mk('div','display:flex;gap:8px;padding:10px;background:#0f172a;border-bottom:1px solid #1e293b');var bStrip=mk('button','padding:6px 12px;border-radius:8px;border:1px solid #38bdf8;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer','📜 Strip');var bPaged=mk('button','padding:6px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:12px;font-weight:700;cursor:pointer','📖 Paged');var body=mk('div','padding:10px');var ci=0;function drawComic(){body.innerHTML='';if(mode==='strip'){v.pages.forEach(function(p,i){var img=mk('img','width:100%;max-width:740px;height:auto;display:block;margin:0 auto 10px;border-radius:8px;cursor:zoom-in');img.src=p.imageUrl;img.alt=p.caption||(v.title+' P.'+(i+1));img.onclick=function(){openLb(p.imageUrl,img.alt);};body.appendChild(img);});}else{var p=v.pages[ci]||v.pages[0];var img=mk('img','width:100%;max-width:740px;height:auto;display:block;margin:0 auto;border-radius:8px;cursor:zoom-in');img.src=p.imageUrl;img.alt=p.caption||v.title;img.onclick=function(){openLb(p.imageUrl,img.alt);};body.appendChild(img);var nav=mk('div','display:flex;justify-content:center;align-items:center;gap:12px;margin-top:10px');var prev=mk('button','padding:6px 12px;border-radius:8px;border:none;background:#334155;color:#fff;cursor:pointer','← Prev');var next=mk('button','padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#fff;cursor:pointer','Next →');prev.onclick=function(){ci=(ci-1+v.pages.length)%v.pages.length;drawComic();};next.onclick=function(){ci=(ci+1)%v.pages.length;drawComic();};nav.appendChild(prev);nav.appendChild(mk('span','font-size:12.5px;color:#cbd5e1',(ci+1)+' / '+v.pages.length));nav.appendChild(next);body.appendChild(nav);}}bStrip.onclick=function(){mode='strip';drawComic();};bPaged.onclick=function(){mode='paged';drawComic();};bar.appendChild(bStrip);bar.appendChild(bPaged);stage.appendChild(bar);stage.appendChild(body);drawComic();}else{var si=0;var imgBox=mk('div','padding:12px;text-align:center');var simg=mk('img','width:100%;aspect-ratio:16/9;object-fit:contain;border-radius:8px;background:#000;cursor:zoom-in;display:block');var scap=mk('div','margin-top:8px;font-size:13px;color:#cbd5e1;min-height:18px');var nav=mk('div','display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#0f172a;border-top:1px solid #1e293b');var bp=mk('button','padding:7px 14px;border-radius:8px;border:none;background:#334155;color:#fff;font-weight:700;cursor:pointer','← Prev');var ind=mk('span','font-size:13px;font-weight:700;color:#7dd3fc','');var bn=mk('button','padding:7px 14px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer','Next →');function drawSlide(){var p=v.pages[si]||v.pages[0];simg.src=p.imageUrl;simg.alt=p.caption||v.title;simg.onclick=function(){openLb(p.imageUrl,simg.alt);};scap.textContent=p.caption||'';ind.textContent=(si+1)+' / '+v.pages.length;}bp.onclick=function(){si=(si-1+v.pages.length)%v.pages.length;drawSlide();};bn.onclick=function(){si=(si+1)%v.pages.length;drawSlide();};imgBox.appendChild(simg);imgBox.appendChild(scap);nav.appendChild(bp);nav.appendChild(ind);nav.appendChild(bn);stage.appendChild(imgBox);stage.appendChild(nav);drawSlide();}wrap.appendChild(stage);var foot=mk('div','display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px');if(v.downloadUrl&&/^https?:\\/\\//i.test(v.downloadUrl)){var dl=mk('a','padding:8px 14px;border-radius:8px;background:#059669;color:#fff;font-size:13px;font-weight:700;text-decoration:none','⬇️ Download Full File');dl.href=v.downloadUrl;dl.target='_blank';dl.rel='noopener noreferrer';foot.appendChild(dl);}var cp=mk('button','padding:8px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:12px;font-weight:700;cursor:pointer','🔗 Copy Link');cp.onclick=function(){if(navigator.clipboard)navigator.clipboard.writeText(location.href).then(function(){cp.textContent='✅ Copied!';});};foot.appendChild(cp);wrap.appendChild(foot);el.innerHTML='';el.appendChild(wrap);}).catch(function(){el.textContent='Unable to load visual asset.';});});})();`;
}

function buildSlidePreset(): VisualItemRecord {
	return {
		slug: "notebooklm-seo-deck",
		title: "NotebookLM Slide Deck: 2026 Visual SEO Workflow",
		section: "slide",
		summary: "Interactive 16:9 slide deck demonstrating how visual summaries turn into structured search traffic.",
		downloadUrl: "https://fastblog.cc/plugins",
		pages: [
			{
				imageUrl: "https://fastblog.cc/_emdash/api/media/file/ai-gen-202612-8cdddf0f284c41e3.jpg",
				caption: "Slide 1: Why Visual Knowledge Hubs Win Google Search & Discover",
			},
			{
				imageUrl: "https://fastblog.cc/_emdash/api/media/file/ai-gen-202612-e6b51be30789427c.jpg",
				caption: "Slide 2: Turning Slide Decks into Structured Text + Lead Magnets",
			},
		],
		updatedAt: new Date().toISOString(),
	};
}

function buildComicPreset(): VisualItemRecord {
	return {
		slug: "ai-meeting-comic",
		title: "Knowledge Comic: AI Meeting Assistant Playbook",
		section: "comic",
		summary: "Read in vertical strip or single-page comic mode with click-to-zoom HD panels.",
		downloadUrl: "https://fastblog.cc/plugins",
		pages: [
			{
				imageUrl: "https://fastblog.cc/_emdash/api/media/file/ai-gen-202612-e6b51be30789427c.jpg",
				caption: "Panel 1: Capturing every action item without manual notes",
			},
			{
				imageUrl: "https://fastblog.cc/_emdash/api/media/file/ai-gen-202612-8cdddf0f284c41e3.jpg",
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
	slug: z.string().optional(),
	title: z.string().min(1),
	section: z.enum(["infographic", "comic", "slide"]).default("slide"),
	summary: z.string().default(""),
	downloadUrl: z.string().url().optional(),
	pages: z
		.array(
			z.object({
				imageUrl: z.string().url(),
				caption: z.string().default(""),
			}),
		)
		.min(1),
});
const SlugSchema = z.object({ slug: z.string().min(1) });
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
					slug = new URL(routeCtx.request.url).searchParams.get("slug") || "";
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
				const dict = VISUAL_HUB_LITE_MESSAGES[locale] || VISUAL_HUB_LITE_MESSAGES.en;
				const t = (key: VisualHubLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || VISUAL_HUB_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "block_action" && interaction.action_id === "load_slide_preset") {
					const rec = buildSlidePreset();
					await ctx.kv.set(`${KV_ITEM_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "load_comic_preset") {
					const rec = buildComicPreset();
					await ctx.kv.set(`${KV_ITEM_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_visual") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					const pages = parsePageLines(String(vals.pagesText || ""));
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
						summary: String(vals.summary || "").trim(),
						downloadUrl,
						pages,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_ITEM_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title, count: pages.length }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_visual") {
					const slug = String(interaction.value || "").trim();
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
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				await ctx.kv.delete(`${KV_ITEM_PREFIX}${slug}`);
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
