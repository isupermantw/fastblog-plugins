import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("dist/plugin.mjs builds cleanly and exports SandboxedPlugin with admin route, 4 MCP tools & 2 public routes", async () => {
	const distPlugin = path.join(pkgRoot, "dist", "plugin.mjs");
	assert.equal(fs.existsSync(distPlugin), true, "dist/plugin.mjs must exist");

	const mod = await import(`file://${distPlugin.replace(/\\/g, "/")}`);
	const plugin = mod.default;
	assert.equal(typeof plugin.routes.admin.handler, "function");
	assert.equal(plugin.routes.admin.permission, "plugins:manage");
	assert.equal(plugin.routes["public-videos"].public, true);
	assert.equal(plugin.routes["embed.js"].public, true);

	const builtManifest = JSON.parse(
		fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"),
	);
	const rawTools = builtManifest?.mcp?.tools;
	const mcpTools = (Array.isArray(rawTools) ? rawTools.map((t) => t.name) : Object.keys(rawTools || {})).sort();
	assert.deepEqual(mcpTools, [
		"get_gallery_stats",
		"get_video",
		"list_videos",
		"sync_folder",
	]);
});

test("emdash-plugin.jsonc enforces minimal Publit.io-only allowedHosts & zero Pro coupling", () => {
	const manifest = JSON.parse(
		fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"),
	);
	assert.equal(manifest.slug, "video-gallery-publitio");
	assert.equal(manifest.license, "MIT");
	assert.deepEqual(manifest.allowedHosts, ["api.publit.io"]);
	assert.deepEqual(manifest.capabilities, ["network:request"]);
});
