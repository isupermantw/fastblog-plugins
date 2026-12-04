import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("newsletter-emailit-byok builds cleanly with Emailit-only allowlist, 4 public routes & 5 MCP tools", async () => {
	const distPlugin = path.join(pkgRoot, "dist", "plugin.mjs");
	assert.equal(fs.existsSync(distPlugin), true);
	const mod = await import(`file://${distPlugin.replace(/\\/g, "/")}`);
	const plugin = mod.default;
	assert.equal(plugin.routes.admin.permission, "plugins:manage");
	assert.equal(plugin.routes["embed-js"].public, true);
	assert.equal(plugin.routes.subscribe.public, true);
	assert.equal(plugin.routes.confirm.public, true);
	assert.equal(plugin.routes.unsubscribe.public, true);

	const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"));
	const rawTools = builtManifest?.mcp?.tools;
	const tools = (Array.isArray(rawTools) ? rawTools.map((t) => t.name) : Object.keys(rawTools || {})).sort();
	assert.deepEqual(tools, ["add_subscriber", "get_stats", "list_subscribers", "send_broadcast", "unsubscribe"]);

	const srcManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"));
	assert.deepEqual(srcManifest.capabilities, ["network:request"]);
	assert.deepEqual(srcManifest.allowedHosts, ["api.emailit.com"]);
});
