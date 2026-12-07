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
import { COURSE_LITE_MESSAGES, type CourseLiteMsgKey } from "./i18n-messages.js";

const KV_COURSE_PREFIX = "course:";

export interface LessonItem {
	id: string;
	title: string;
	videoUrl: string;
}

export interface CourseRecord {
	slug: string;
	title: string;
	description: string;
	lessons: LessonItem[];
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
	return `course-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function isHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

function parseLessonLines(raw: string): LessonItem[] {
	const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	const out: LessonItem[] = [];
	for (let i = 0; i < lines.length; i++) {
		const parts = lines[i]!.split("|").map((p) => p.trim());
		if (parts.length < 2) continue;
		const title = parts[0]!;
		const videoUrl = parts.slice(1).join("|").trim();
		if (title && isHttpUrl(videoUrl)) {
			out.push({ id: `l-${i + 1}`, title, videoUrl });
		}
	}
	return out;
}

async function listCourses(ctx: PluginContext): Promise<CourseRecord[]> {
	const entries = await ctx.kv.list(KV_COURSE_PREFIX);
	const out: CourseRecord[] = [];
	for (const e of entries) {
		const v = e.value as CourseRecord | null;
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
	return `<div data-emdash-course="${slug || "demo"}"></div>\n<script src="${base}/_emdash/api/plugins/course-lms-lite/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	return `(function(){var IFRAME_HOSTS={'youtube.com':1,'www.youtube.com':1,'youtube-nocookie.com':1,'www.youtube-nocookie.com':1,'player.vimeo.com':1,'vimeo.com':1,'media.publit.io':1,'publit.io':1};function isSafeUrl(u){try{var p=new URL(String(u||''));return p.protocol==='https:'||p.protocol==='http:';}catch(e){return false;}}function isAllowedIframe(u){try{var p=new URL(String(u||''));return p.protocol==='https:'&&Boolean(IFRAME_HOSTS[p.hostname.toLowerCase()]);}catch(e){return false;}}document.querySelectorAll('[data-emdash-course]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=(el.getAttribute('data-emdash-course')||'').replace(/[^a-zA-Z0-9_-]/g,'');if(!slug)return;fetch(${JSON.stringify(origin)}+'/_emdash/api/plugins/course-lms-lite/public-course?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){if(!d||!d.course||!d.course.lessons.length){el.textContent='Course not found.';return;}var c=d.course,done={};var idx=0;function render(){var l=c.lessons[idx],doneCount=c.lessons.filter(function(x){return done[x.id]}).length,pct=Math.round(doneCount*100/c.lessons.length),isMp4=/\\.mp4(\\?|$)/i.test(l.videoUrl);el.textContent='';var wrap=document.createElement('div');wrap.style.cssText='border:1px solid #e2e8f0;border-radius:12px;padding:18px;font-family:system-ui,sans-serif;background:#fff';var top=document.createElement('div');top.style.cssText='display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';var titleEl=document.createElement('strong');titleEl.style.fontSize='18px';titleEl.textContent=String(c.title||'');var pctEl=document.createElement('span');pctEl.style.cssText='font-size:13px;color:#475569';pctEl.textContent=doneCount+'/'+c.lessons.length+' ('+pct+'%)';top.appendChild(titleEl);top.appendChild(pctEl);wrap.appendChild(top);var barBg=document.createElement('div');barBg.style.cssText='height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:14px';var barFill=document.createElement('div');barFill.style.cssText='height:100%;background:#16a34a;width:'+pct+'%';barBg.appendChild(barFill);wrap.appendChild(barBg);if(isSafeUrl(l.videoUrl)){if(isMp4){var v=document.createElement('video');v.controls=true;v.style.cssText='width:100%;border-radius:10px';v.src=l.videoUrl;wrap.appendChild(v);}else if(isAllowedIframe(l.videoUrl)){var ifr=document.createElement('iframe');ifr.style.cssText='width:100%;aspect-ratio:16/9;border:0;border-radius:10px';ifr.allowFullscreen=true;ifr.setAttribute('referrerpolicy','strict-origin-when-cross-origin');ifr.src=l.videoUrl;wrap.appendChild(ifr);}else{var a=document.createElement('a');a.href=l.videoUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open Lesson Video';a.style.cssText='display:inline-block;padding:10px 16px;border-radius:8px;background:#2563eb;color:#fff;font-weight:600;text-decoration:none';wrap.appendChild(a);}}var row=document.createElement('div');row.style.cssText='margin:12px 0;display:flex;justify-content:space-between;align-items:center';var lt=document.createElement('span');lt.style.fontWeight='600';lt.textContent=String(l.title||'');var doneBtn=document.createElement('button');doneBtn.type='button';doneBtn.style.cssText='padding:8px 14px;border:none;border-radius:8px;color:#fff;cursor:pointer;background:'+(done[l.id]?'#16a34a':'#0f172a');doneBtn.textContent=done[l.id]?'Completed ✓':'Mark Complete';doneBtn.addEventListener('click',function(){done[l.id]=!done[l.id];render();});row.appendChild(lt);row.appendChild(doneBtn);wrap.appendChild(row);var list=document.createElement('div');list.style.cssText='display:flex;flex-direction:column;gap:6px';c.lessons.forEach(function(item,i){var b=document.createElement('button');b.type='button';b.textContent=(done[item.id]?'✅ ':'⬜ ')+String(item.title||'');b.style.cssText='text-align:left;padding:8px 10px;border:1px solid '+(i===idx?'#2563eb':'#e2e8f0')+';border-radius:8px;background:'+(i===idx?'#eff6ff':'#f8fafc')+';cursor:pointer';b.addEventListener('click',function(){idx=i;render();});list.appendChild(b);});wrap.appendChild(list);el.appendChild(wrap);}render();});});})();`;
}

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, courses, origin] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listCourses(ctx),
		getSiteOrigin(ctx),
	]);
	const dict = COURSE_LITE_MESSAGES[locale] || COURSE_LITE_MESSAGES.en;
	const t = (key: CourseLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || COURSE_LITE_MESSAGES.en[key], vars);

	const totalLessons = courses.reduce((sum, c) => sum + c.lessons.length, 0);
	const latestSlug = courses[0]?.slug || "demo";

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/sandbox-course-lms-lite",
		checklist: [
			{ done: Boolean(origin), label: "Site Origin", detail: origin || "Set Public Site Origin in Settings" },
			{ done: courses.length > 0, label: t("stats.courses"), detail: `${courses.length} course(s)` },
			{ done: totalLessons > 0, label: t("stats.lessons"), detail: `${totalLessons} lesson(s)` },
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
		{ key: "lessons", label: t("col.lessons"), format: "badge" },
		{ key: "deleteBtn", label: t("col.action"), format: "element" },
	];

	const rows = courses.map((c) => ({
		id: c.slug,
		title: `${c.title} (${c.slug})`,
		lessons: `${c.lessons.length}`,
		deleteBtn: elements.button("delete_course", t("btn.delete"), { style: "danger", value: c.slug }),
	}));

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("stats.courses"), value: courses.length },
			{ label: t("stats.lessons"), value: totalLessons },
		]),
		...guideBlocks,
		blocks.header(t("embed.header")),
		blocks.context(t("embed.hint")),
		blocks.code({ code: buildEmbedCode(origin, latestSlug) }),
		blocks.divider(),
		blocks.header(t("form.header")),
		blocks.form({
			blockId: "course_form",
			submit: { label: t("form.submit"), actionId: "save_course" },
			fields: [
				elements.textInput("title", t("field.title"), { placeholder: t("field.titlePh") }),
				elements.textInput("description", t("field.desc"), { placeholder: t("field.descPh") }),
				elements.textInput("lessonsText", t("field.lessons"), { placeholder: t("field.lessonsPh"), multiline: true }),
			],
		}),
		blocks.divider(),
		blocks.header(t("table.header")),
		blocks.table({
			blockId: "courses_table",
			columns,
			rows,
			pageActionId: "courses_page",
			emptyText: t("empty"),
		}),
	];

	return { blocks: pageBlocks, ...(toast ? { toast } : {}) };
}

const UpsertCourseSchema = z.object({
	slug: z.string().optional(),
	title: z.string().min(1),
	description: z.string().default(""),
	lessons: z
		.array(z.object({ id: z.string().optional(), title: z.string().min(1), videoUrl: z.string().url().refine(isHttpUrl, "Must be http(s) URL") }))
		.min(1),
});
const SlugSchema = z.object({ slug: z.string().min(1) });
const EmptySchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-course": pluginRoute({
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
				const course = slug ? await ctx.kv.get<CourseRecord>(`${KV_COURSE_PREFIX}${slug}`) : null;
				return { course: course || null };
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
				const dict = COURSE_LITE_MESSAGES[locale] || COURSE_LITE_MESSAGES.en;
				const t = (key: CourseLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || COURSE_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "form_submit" && interaction.action_id === "save_course") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					const lessons = parseLessonLines(String(vals.lessonsText || ""));
					if (!title || lessons.length === 0) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const slug = makeSlug(title);
					const rec: CourseRecord = {
						slug,
						title,
						description: String(vals.description || "").trim(),
						lessons,
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_COURSE_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title, count: lessons.length }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_course") {
					const slug = String(interaction.value || "").trim();
					if (slug) {
						await ctx.kv.delete(`${KV_COURSE_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}
				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-courses": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ courses: await listCourses(ctx) }),
		}),
		"mcp-upsert-course": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertCourseSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: CourseRecord = {
					slug,
					title: parsed.title,
					description: parsed.description,
					lessons: parsed.lessons.map((l, idx) => ({ id: l.id || `l-${idx + 1}`, title: l.title, videoUrl: l.videoUrl })),
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_COURSE_PREFIX}${slug}`, rec);
				return { ok: true, course: rec };
			},
		}),
		"mcp-delete-course": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				await ctx.kv.delete(`${KV_COURSE_PREFIX}${slug}`);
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
			list_courses: {
				description: "List all courses in Course LMS Lite.",
				route: "mcp-list-courses",
				input: EmptySchema,
			},
			upsert_course: {
				description: "Create or update a mini-course with video lessons.",
				route: "mcp-upsert-course",
				input: UpsertCourseSchema,
			},
			delete_course: {
				description: "Delete a course by slug.",
				route: "mcp-delete-course",
				input: SlugSchema,
				destructive: true,
			},
			get_embed_code: {
				description: "Get the 1-line HTML course player embed snippet for a course slug.",
				route: "mcp-get-embed",
				input: SlugSchema,
			},
		},
	},
};

export default plugin;
