import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("digital-store-lite builds cleanly with zero capabilities, 2 public routes & 4 MCP tools", async () => {
	const distPlugin = path.join(pkgRoot, "dist", "plugin.mjs");
	assert.equal(fs.existsSync(distPlugin), true);
	const mod = await import(`file://${distPlugin.replace(/\\/g, "/")}`);
	const plugin = mod.default;
	assert.equal(plugin.routes.admin.permission, "plugins:manage");
	assert.equal(plugin.routes["public-catalog"].public, true);
	assert.equal(plugin.routes["embed-js"].public, true);

	const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"));
	const rawTools = builtManifest?.mcp?.tools;
	const tools = (Array.isArray(rawTools) ? rawTools.map((t) => t.name) : Object.keys(rawTools || {})).sort();
	assert.deepEqual(tools, ["delete_product", "get_embed_code", "list_products", "upsert_product"]);

	const srcManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"));
	assert.deepEqual(srcManifest.capabilities, []);
	assert.deepEqual(srcManifest.allowedHosts, []);
});
