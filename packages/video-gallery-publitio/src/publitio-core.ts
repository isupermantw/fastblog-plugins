/**
 * Pure Web Crypto SHA-1 Publit.io REST API v1 Client for EmDash Sandbox Plugins.
 * Zero Node dependencies; `apiSecret` never leaves the sandbox isolate.
 */

export interface PublitioFolder {
	id: string;
	name: string;
	path: string;
	parentId: string | null;
}

export interface PublitioVideoRecord {
	id: string;
	title: string;
	description: string;
	folderId: string;
	folderName: string;
	durationSeconds: number;
	thumbnailUrl: string;
	embedUrl: string;
	hlsUrl: string;
	createdAt: string;
}

export async function sha1Hex(text: string): Promise<string> {
	const data = new TextEncoder().encode(text);
	const digest = await crypto.subtle.digest("SHA-1", data);
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export async function buildPublitioAuthParams(
	apiKey: string,
	apiSecret: string,
	nowSec = Math.floor(Date.now() / 1000),
	nonceOverride?: string,
): Promise<{
	api_key: string;
	api_timestamp: string;
	api_nonce: string;
	api_signature: string;
}> {
	const key = String(apiKey || "").trim();
	const secret = String(apiSecret || "").trim();
	if (!key || !secret) {
		throw new Error("Missing Publit.io API Key or API Secret");
	}
	const rand = new Uint32Array(1);
	crypto.getRandomValues(rand);
	const api_nonce = nonceOverride || String(10000000 + (rand[0]! % 90000000));
	const api_timestamp = String(nowSec);
	const api_signature = await sha1Hex(`${api_timestamp}${api_nonce}${secret}`);
	return { api_key: key, api_timestamp, api_nonce, api_signature };
}

export type SimpleFetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function publitioRequest(
	method: "GET" | "POST",
	path: string,
	apiKey: string,
	apiSecret: string,
	params: Record<string, string | undefined> = {},
	fetchImpl: SimpleFetch = fetch,
): Promise<any> {
	const auth = await buildPublitioAuthParams(apiKey, apiSecret);
	const qs = new URLSearchParams(auth);
	const cleanPath = path.startsWith("/") ? path : `/${path}`;
	let url = `https://api.publit.io/v1${cleanPath}?${qs.toString()}`;
	const init: RequestInit = { method, headers: { Accept: "application/json" } };

	if (method === "GET") {
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined && v !== "") {
				url += `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`;
			}
		}
	} else {
		const fd = new URLSearchParams();
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined && v !== "") fd.set(k, v);
		}
		init.headers = {
			Accept: "application/json",
			"Content-Type": "application/x-www-form-urlencoded",
		};
		init.body = fd.toString();
	}

	const res = await fetchImpl(url, init);
	const json: any = await res.json().catch(() => ({}));
	if (!res.ok || json?.success === false) {
		const msg = json?.error?.message || json?.message || `Publit.io API HTTP ${res.status}`;
		throw new Error(msg);
	}
	return json;
}

export async function listPublitioFolderTree(
	apiKey: string,
	apiSecret: string,
	fetchImpl: SimpleFetch = fetch,
): Promise<PublitioFolder[]> {
	const data = await publitioRequest("GET", "/folders/tree", apiKey, apiSecret, {}, fetchImpl);
	const raw = Array.isArray(data?.folders) ? data.folders : [];
	return raw.map((f: any) => ({
		id: String(f.id || ""),
		name: String(f.name || ""),
		path: String(f.path || f.name || ""),
		parentId: f.parent_id ? String(f.parent_id) : null,
	}));
}

export function resolveFolderIdFromTree(
	spec: string,
	folders: PublitioFolder[],
): string {
	const clean = String(spec || "").trim().replace(/^\/+|\/+$/g, "");
	if (!clean) return "";
	const byId = folders.find((f) => f.id === clean);
	if (byId) return byId.id;
	const lower = clean.toLowerCase();
	const byName = folders.find(
		(f) => f.name.toLowerCase() === lower || f.path.replace(/^\/+|\/+$/g, "").toLowerCase() === lower,
	);
	return byName ? byName.id : clean;
}

export async function listPublitioVideosInFolder(
	apiKey: string,
	apiSecret: string,
	folderId: string,
	playerId = "",
	limit = 100,
	fetchImpl: SimpleFetch = fetch,
): Promise<PublitioVideoRecord[]> {
	const data = await publitioRequest(
		"GET",
		"/files/list",
		apiKey,
		apiSecret,
		{
			filter_type: "video",
			folder: folderId || undefined,
			limit: String(Math.min(100, Math.max(1, limit))),
			order: "date:desc",
		},
		fetchImpl,
	);
	const raw = Array.isArray(data?.files) ? data.files : [];
	const playerSuffix = playerId ? `?player=${encodeURIComponent(playerId)}` : "";
	return raw.map((f: any) => {
		const id = String(f.id || "");
		return {
			id,
			title: String(f.title || f.public_id || id),
			description: String(f.description || ""),
			folderId: String(f.folder_id || folderId || ""),
			folderName: String(f.folder || ""),
			durationSeconds: Math.max(0, Math.round(Number(f.duration || 0))),
			thumbnailUrl: String(f.url_thumbnail || ""),
			embedUrl:
				String(f.url_embed || "") ||
				(id ? `https://media.publit.io/file/${encodeURIComponent(id)}.html${playerSuffix}` : ""),
			hlsUrl: String(f.url_hls || f.hls_url || ""),
			createdAt: String(f.created_at || ""),
		};
	});
}

export async function buildSignedPublitioUpload(
	apiKey: string,
	apiSecret: string,
	options: {
		folderId?: string;
		title?: string;
		privacy?: "0" | "1";
		optionDownload?: "0" | "1";
		optionHls?: "0" | "1";
	} = {},
) {
	const auth = await buildPublitioAuthParams(apiKey, apiSecret);
	const qs = new URLSearchParams(auth);
	return {
		uploadUrl: `https://api.publit.io/v1/files/create?${qs.toString()}`,
		fields: {
			folder: String(options.folderId || "").trim(),
			title: String(options.title || "").trim(),
			privacy: options.privacy === "0" ? "0" : "1",
			option_download: options.optionDownload === "1" ? "1" : "0",
			option_hls: options.optionHls === "0" ? "0" : "1",
		},
	};
}

export function formatDuration(seconds: number): string {
	const total = Math.max(0, Math.floor(Number(seconds) || 0));
	if (total <= 0) return "0:00";
	const hrs = Math.floor(total / 3600);
	const mins = Math.floor((total % 3600) / 60);
	const secs = total % 60;
	if (hrs > 0) return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
	return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function buildEmbedSnippet(siteOrigin: string, folderId = ""): string {
	const origin = String(siteOrigin || "https://your-site.com").replace(/\/+$/, "");
	const folderAttr = folderId ? ` data-folder="${folderId.replace(/"/g, "")}"` : "";
	return `<div id="publitio-video-gallery"${folderAttr}></div>\n<script src="${origin}/_emdash/api/plugins/video-gallery-publitio/embed-js" defer></script>`;
}
