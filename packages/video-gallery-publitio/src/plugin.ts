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
	handleGuideKitAction,
	loadGuideKitState,
	resolveSandboxUiLocale,
	UI_LOCALE_LABELS,
} from "../../../shared/block-guide-kit.js";
import {
	buildEmbedSnippet,
	buildSignedPublitioUpload,
	formatDuration,
	listPublitioFolderTree,
	listPublitioVideosInFolder,
	resolveFolderIdFromTree,
	type PublitioVideoRecord,
} from "./publitio-core.js";
import {
	VIDEO_GALLERY_MESSAGES,
	type VideoGalleryMsgKey,
} from "./i18n-messages.js";

const KV_CATALOG_KEY = "publitio_catalog_v1";

interface StoredCatalog {
	videos: PublitioVideoRecord[];
	folders: Array<{ id: string; name: string; path: string }>;
	rootFolderId: string;
	lastSyncedAt: string;
}

interface PluginSettings {
	publitioApiKey: string;
	publitioApiSecret: string;
	publitioFolder: string;
	publitioPlayerId: string;
	siteOrigin: string;
}

async function loadSettings(ctx: PluginContext): Promise<PluginSettings> {
	const [publitioApiKey, publitioApiSecret, publitioFolder, publitioPlayerId, siteOrigin] =
		await Promise.all([
			ctx.settings.get<string>("publitioApiKey"),
			ctx.settings.get<string>("publitioApiSecret"),
			ctx.settings.get<string>("publitioFolder"),
			ctx.settings.get<string>("publitioPlayerId"),
			ctx.settings.get<string>("siteOrigin"),
		]);
	return {
		publitioApiKey: String(publitioApiKey || "").trim(),
		publitioApiSecret: String(publitioApiSecret || "").trim(),
		publitioFolder: String(publitioFolder || "").trim(),
		publitioPlayerId: String(publitioPlayerId || "").trim(),
		siteOrigin: String(siteOrigin || "").trim().replace(/\/+$/, ""),
	};
}

async function loadCatalog(ctx: PluginContext): Promise<StoredCatalog> {
	const stored = await ctx.kv.get<StoredCatalog>(KV_CATALOG_KEY);
	if (stored && Array.isArray(stored.videos)) {
		return {
			videos: stored.videos,
			folders: Array.isArray(stored.folders) ? stored.folders : [],
			rootFolderId: String(stored.rootFolderId || ""),
			lastSyncedAt: String(stored.lastSyncedAt || ""),
		};
	}
	return { videos: [], folders: [], rootFolderId: "", lastSyncedAt: "" };
}

async function syncPublitioCatalog(
	ctx: PluginContext,
	folderOverride = "",
): Promise<StoredCatalog> {
	const settings = await loadSettings(ctx);
	if (!settings.publitioApiKey || !settings.publitioApiSecret) {
		throw new Error("Missing Publit.io API Key or API Secret in Plugin Settings");
	}
	const fetchImpl = ctx.http?.fetch ? ctx.http.fetch.bind(ctx.http) : fetch;
	const folderTree = await listPublitioFolderTree(
		settings.publitioApiKey,
		settings.publitioApiSecret,
		fetchImpl,
	);
	const targetSpec = folderOverride.trim() || settings.publitioFolder;
	const rootFolderId = targetSpec ? resolveFolderIdFromTree(targetSpec, folderTree) : "";

	const childFolders = folderTree.filter((f) =>
		rootFolderId ? f.parentId === rootFolderId : !f.parentId,
	);
	const folderNameById = new Map<string, string>();
	for (const f of folderTree) {
		folderNameById.set(f.id, f.name);
	}

	const scanTargets = [
		{ id: rootFolderId, name: folderNameById.get(rootFolderId) || "" },
		...childFolders.map((c) => ({ id: c.id, name: c.name })),
	];

	const seen = new Set<string>();
	const videos: PublitioVideoRecord[] = [];
	for (const target of scanTargets) {
		const list = await listPublitioVideosInFolder(
			settings.publitioApiKey,
			settings.publitioApiSecret,
			target.id,
			settings.publitioPlayerId,
			100,
			fetchImpl,
		);
		for (const item of list) {
			if (!item.id || seen.has(item.id)) continue;
			seen.add(item.id);
			videos.push({
				...item,
				folderName: folderNameById.get(item.folderId) || target.name || item.folderName || "Root",
			});
		}
	}

	const catalog: StoredCatalog = {
		videos: videos.slice(0, 250),
		folders: childFolders.map((c) => ({ id: c.id, name: c.name, path: c.path })),
		rootFolderId,
		lastSyncedAt: new Date().toISOString(),
	};
	await ctx.kv.set(KV_CATALOG_KEY, catalog);
	return catalog;
}

function buildEmbedScript(origin: string): string {
	const safeOrigin = JSON.stringify(origin);
	return `(function(){
  var root = document.getElementById('publitio-video-gallery');
  if (!root || root.dataset.vgpBooted) return;
  root.dataset.vgpBooted = '1';
  var folder = root.getAttribute('data-folder') || '';
  var apiUrl = ${safeOrigin} + '/_emdash/api/plugins/video-gallery-publitio/public-videos' + (folder ? '?folder=' + encodeURIComponent(folder) : '');
  function esc(s){return String(s||'').replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];});}
  root.innerHTML = '<div style="padding:16px;color:#64748b;font-family:system-ui,sans-serif">Loading video gallery...</div>';
  fetch(apiUrl).then(function(r){return r.json();}).then(function(payload){
    var data = payload && payload.data ? payload.data : payload;
    var items = (data && Array.isArray(data.videos)) ? data.videos : [];
    if (!items.length) {
      root.innerHTML = '<div style="padding:16px;color:#64748b;font-family:system-ui,sans-serif">No videos available yet.</div>';
      return;
    }
    var html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;font-family:system-ui,sans-serif">';
    items.forEach(function(v){
      html += '<div style="border:1px solid rgba(148,163,184,0.28);border-radius:12px;overflow:hidden;background:#0f172a;color:#f8fafc">';
      html += '<div style="position:relative;aspect-ratio:16/9;background:#020617"><iframe src="' + esc(v.embedUrl) + '" title="' + esc(v.title) + '" loading="lazy" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>';
      html += '<div style="padding:12px"><div style="font-weight:700;font-size:15px;line-height:1.4">' + esc(v.title) + '</div>';
      if (v.folderName) html += '<div style="margin-top:4px;font-size:12px;color:#94a3b8">' + esc(v.folderName) + '</div>';
      html += '</div></div>';
    });
    html += '</div>';
    root.innerHTML = html;
  }).catch(function(){
    root.innerHTML = '<div style="padding:16px;color:#ef4444;font-family:system-ui,sans-serif">Failed to load video gallery.</div>';
  });
})();`;
}

async function renderAdminDashboard(
	routeCtx: Pick<SandboxedRouteContext, "ui"> | undefined,
	ctx: PluginContext,
	extra?: {
		toast?: BlockResponse["toast"];
		showEmbed?: boolean;
		signedUpload?: { uploadUrl: string; fields: Record<string, string> } | null;
	},
): Promise<BlockResponse> {
	const [settings, catalog, locale, guideState] = await Promise.all([
		loadSettings(ctx),
		loadCatalog(ctx),
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
	]);

	const dict = VIDEO_GALLERY_MESSAGES[locale] || VIDEO_GALLERY_MESSAGES["zh-TW"];
	const t = (key: VideoGalleryMsgKey, params?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || VIDEO_GALLERY_MESSAGES["zh-TW"][key], params);

	const configured = Boolean(settings.publitioApiKey && settings.publitioApiSecret);

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		checklist: [
			{ label: t("guide.step1"), detail: t("empty.desc"), done: configured },
			{ label: t("guide.step2"), detail: t("btn.syncNow"), done: catalog.videos.length > 0 },
			{ label: t("guide.step3"), detail: t("embed.hint"), done: Boolean(settings.siteOrigin) },
		],
		steps: [
			{ title: t("guide.step1"), description: t("empty.desc") },
			{ title: t("guide.step2"), description: t("btn.syncNow") },
			{ title: t("guide.step3"), description: t("embed.hint") },
		],
		faq: [
			{ q: "Does this expose Publit.io API Secret to browsers?", a: "No. All signatures are generated server-side inside the EmDash Sandbox." },
			{ q: "Does it require FastBlog Pro?", a: "No. This is a standalone MIT open-source Publit.io BYOK plugin for any EmDash v1.5+ site." },
		],
		labels: {
			checklistTitle: "Quick Setup Checklist",
			progressLabel: "{done}/{total}",
			tourButtonLabel: "Start Guide",
			replayButtonLabel: "Replay Guide",
			stepBadgePrefix: "Step",
			prevLabel: "Back",
			nextLabel: "Next",
			finishLabel: "Done",
			closeLabel: "Close",
			faqTitle: "FAQ",
		},
	});

	const lastSyncLabel = catalog.lastSyncedAt
		? catalog.lastSyncedAt.slice(0, 16).replace("T", " ")
		: t("stats.never");

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		...guideBlocks,
		blocks.section(
			`**${configured ? t("status.ready") : t("status.unconfigured")}**  ·  **${t("stats.videos")}:** ${catalog.videos.length}  ·  **${t("stats.folders")}:** ${catalog.folders.length}  ·  **${t("stats.lastSync")}:** ${lastSyncLabel}`,
		),
		blocks.actions([
			elements.button("sync_publitio", t("btn.syncNow"), { style: "primary" }),
			elements.button("gen_upload_sig", t("btn.genUpload")),
			elements.button("show_embed", t("btn.copyEmbed")),
			elements.button("clear_catalog", t("btn.clearCache"), { style: "danger" }),
		]),
	];

	if (extra?.showEmbed) {
		pageBlocks.push(
			blocks.divider(),
			blocks.header(t("embed.heading")),
			blocks.section(t("embed.hint")),
			blocks.section(`\`\`\`html\n${buildEmbedSnippet(settings.siteOrigin, catalog.rootFolderId)}\n\`\`\``),
		);
	}

	if (extra?.signedUpload) {
		pageBlocks.push(
			blocks.divider(),
			blocks.header(t("upload.heading")),
			blocks.section(
				`\`\`\`text\nPOST ${extra.signedUpload.uploadUrl}\nFormData: ${JSON.stringify(extra.signedUpload.fields)}\n\`\`\``,
			),
		);
	}

	pageBlocks.push(blocks.divider());

	if (catalog.videos.length === 0) {
		pageBlocks.push(blocks.section(`**${t("empty.title")}** — ${t("empty.desc")}`));
	} else {
		const columns: TableColumn[] = [
			{ key: "title", label: t("table.title") },
			{ key: "folder", label: t("table.folder") },
			{ key: "duration", label: t("table.duration") },
			{ key: "id", label: t("table.id") },
		];
		const rows = catalog.videos.slice(0, 60).map((v) => ({
			title: v.title,
			folder: v.folderName || "Root",
			duration: formatDuration(v.durationSeconds),
			id: v.id,
		}));
		pageBlocks.push(
			blocks.table({
				blockId: "publitio_videos_table",
				pageActionId: "publitio_videos_page",
				columns,
				rows,
			}),
		);
	}

	return {
		blocks: pageBlocks,
		...(extra?.toast ? { toast: extra.toast } : {}),
	};
}

const ListVideosInputSchema = z.object({
	folder: z.string().optional(),
	limit: z.number().int().min(1).max(100).optional(),
});

const VideoIdInputSchema = z.object({
	id: z.string().min(1),
});

const SyncFolderInputSchema = z.object({
	folder: z.string().optional(),
});

const EmptyInputSchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"public-videos": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const catalog = await loadCatalog(ctx);
				const url = new URL(routeCtx.request.url);
				const folderFilter = String(url.searchParams.get("folder") || "").trim().toLowerCase();
				const videos = folderFilter
					? catalog.videos.filter(
							(v) =>
								v.folderId.toLowerCase() === folderFilter ||
								v.folderName.toLowerCase() === folderFilter,
						)
					: catalog.videos;
				return {
					videos: videos.map((v) => ({
						id: v.id,
						title: v.title,
						description: v.description,
						folderId: v.folderId,
						folderName: v.folderName,
						durationSeconds: v.durationSeconds,
						thumbnailUrl: v.thumbnailUrl,
						embedUrl: v.embedUrl,
					})),
					folders: catalog.folders,
				};
			},
		}),

		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async (_routeCtx, ctx) => {
				const settings = await loadSettings(ctx);
				const origin = settings.siteOrigin || "";
				return pluginResponse({
					status: 200,
					headers: {
						"content-type": "application/javascript; charset=utf-8",
						"cache-control": "public, max-age=300",
					},
					body: { kind: "text", value: buildEmbedScript(origin) },
				});
			},
		}),

		admin: pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const interaction = (routeCtx.input ?? { type: "page_load", page: "/videos" }) as BlockInteraction;
				const guideResult = await handleGuideKitAction(interaction, ctx, 3);
				if (guideResult.handled) {
					const toast: BlockResponse["toast"] | undefined = guideResult.localeChangedTo
						? { type: "success", message: `Language: ${UI_LOCALE_LABELS[guideResult.localeChangedTo]}` }
						: undefined;
					return renderAdminDashboard(routeCtx, ctx, { toast });
				}

				const locale = await resolveSandboxUiLocale(routeCtx, ctx);
				const dict = VIDEO_GALLERY_MESSAGES[locale] || VIDEO_GALLERY_MESSAGES["zh-TW"];
				const t = (key: VideoGalleryMsgKey, params?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || VIDEO_GALLERY_MESSAGES["zh-TW"][key], params);

				if (interaction.type === "block_action") {
					const actionId = String(interaction.action_id || "");
					if (actionId === "sync_publitio") {
						try {
							const synced = await syncPublitioCatalog(ctx);
							return renderAdminDashboard(routeCtx, ctx, {
								toast: {
									type: "success",
									message: t("toast.synced", {
										count: synced.videos.length,
										folders: synced.folders.length,
									}),
								},
							});
						} catch (err: any) {
							return renderAdminDashboard(routeCtx, ctx, {
								toast: {
									type: "error",
									message: t("toast.syncFailed", { error: err?.message || "Unknown error" }),
								},
							});
						}
					}

					if (actionId === "gen_upload_sig") {
						try {
							const settings = await loadSettings(ctx);
							const catalog = await loadCatalog(ctx);
							const signed = await buildSignedPublitioUpload(
								settings.publitioApiKey,
								settings.publitioApiSecret,
								{
									folderId: catalog.rootFolderId || settings.publitioFolder,
									privacy: "1",
									optionDownload: "0",
									optionHls: "1",
								},
							);
							return renderAdminDashboard(routeCtx, ctx, { signedUpload: signed });
						} catch (err: any) {
							return renderAdminDashboard(routeCtx, ctx, {
								toast: {
									type: "error",
									message: t("toast.syncFailed", { error: err?.message || "Unknown error" }),
								},
							});
						}
					}

					if (actionId === "show_embed") {
						return renderAdminDashboard(routeCtx, ctx, { showEmbed: true });
					}

					if (actionId === "clear_catalog") {
						await ctx.kv.set(KV_CATALOG_KEY, {
							videos: [],
							folders: [],
							rootFolderId: "",
							lastSyncedAt: "",
						});
						return renderAdminDashboard(routeCtx, ctx, {
							toast: { type: "info", message: t("toast.cleared") },
						});
					}
				}

				return renderAdminDashboard(routeCtx, ctx);
			},
		}),

		"mcp-list-videos": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as { folder?: string; limit?: number };
				const catalog = await loadCatalog(ctx);
				const folder = String(body.folder || "").trim().toLowerCase();
				const limit = Math.min(100, Math.max(1, Number(body.limit || 50)));
				const filtered = folder
					? catalog.videos.filter(
							(v) =>
								v.folderId.toLowerCase() === folder ||
								v.folderName.toLowerCase() === folder,
						)
					: catalog.videos;
				return { total: filtered.length, videos: filtered.slice(0, limit) };
			},
		}),

		"mcp-get-video": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as { id?: string };
				const id = String(body.id || "").trim();
				const catalog = await loadCatalog(ctx);
				const video = catalog.videos.find((v) => v.id === id) || null;
				return { video };
			},
		}),

		"mcp-sync-folder": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as { folder?: string };
				const synced = await syncPublitioCatalog(ctx, String(body.folder || ""));
				return {
					syncedVideos: synced.videos.length,
					syncedFolders: synced.folders.length,
					rootFolderId: synced.rootFolderId,
					lastSyncedAt: synced.lastSyncedAt,
				};
			},
		}),

		"mcp-stats": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				const catalog = await loadCatalog(ctx);
				return {
					totalVideos: catalog.videos.length,
					totalFolders: catalog.folders.length,
					lastSyncedAt: catalog.lastSyncedAt || null,
				};
			},
		}),
	},

	mcp: {
		tools: {
			list_videos: {
				description: "List synced Publit.io videos with optional folder filter.",
				route: "mcp-list-videos",
				input: ListVideosInputSchema,
				destructive: false,
			},
			get_video: {
				description: "Get full metadata and embed URL for a synced Publit.io video by ID.",
				route: "mcp-get-video",
				input: VideoIdInputSchema,
				destructive: false,
			},
			sync_folder: {
				description: "Sync videos and subfolders from your configured Publit.io folder.",
				route: "mcp-sync-folder",
				input: SyncFolderInputSchema,
				destructive: false,
			},
			get_gallery_stats: {
				description: "Get aggregated counts of synced Publit.io videos and folders.",
				route: "mcp-stats",
				input: EmptyInputSchema,
				destructive: false,
			},
		},
	},
};

export default plugin;
