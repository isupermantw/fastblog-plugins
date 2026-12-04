import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("customer-tier-lite builds cleanly with zero capabilities & 4 MCP tools", async () => {
	const distPlugin = path.join(pkgRoot, "dist", "plugin.mjs");
	assert.equal(fs.existsSync(distPlugin), true);
	const mod = await import(`file://${distPlugin.replace(/\\/g, "/")}`);
	const plugin = mod.default;
	assert.equal(plugin.routes.admin.permission, "plugins:manage");

	const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"));
	const rawTools = builtManifest?.mcp?.tools;
	const tools = (Array.isArray(rawTools) ? rawTools.map((t) => t.name) : Object.keys(rawTools || {})).sort();
	assert.deepEqual(tools, ["export_csv", "get_tier_summary", "list_customers", "record_purchase"]);

	const srcManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"));
	assert.deepEqual(srcManifest.capabilities, []);
	assert.deepEqual(srcManifest.allowedHosts, []);
});
