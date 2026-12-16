import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("visual-hub-lite builds cleanly with zero capabilities, 2 public routes & 4 MCP tools", async () => {
	const distPlugin = path.join(pkgRoot, "dist", "plugin.mjs");
	assert.equal(fs.existsSync(distPlugin), true);
	const mod = await import(`file://${distPlugin.replace(/\\/g, "/")}`);
	const plugin = mod.default;
	assert.equal(plugin.routes.admin.permission, "plugins:manage");
	assert.equal(plugin.routes["public-visual"].public, true);
	assert.equal(plugin.routes["embed-js"].public, true);

	const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"));
	const rawTools = builtManifest?.mcp?.tools;
	const tools = (Array.isArray(rawTools) ? rawTools.map((t) => t.name) : Object.keys(rawTools || {})).sort();
	assert.deepEqual(tools, ["delete_visual", "get_embed_code", "list_visuals", "upsert_visual"]);

	const srcManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"));
	assert.deepEqual(srcManifest.capabilities, []);
	assert.deepEqual(srcManifest.allowedHosts, []);
	const deleteTool = Array.isArray(rawTools)
		? rawTools.find((t) => t.name === "delete_visual")
		: rawTools?.delete_visual;
	assert.equal(deleteTool?.destructive, true);

	// Verify embed-js uses zero innerHTML and validates URLs via isSafeUrl
	const embedRes = await plugin.routes["embed-js"].handler(
		{ request: new Request("https://example.com/_emdash/api/plugins/visual-hub-lite/embed-js") },
		{ settings: { get: async () => "https://example.com" } },
	);
	const embedBody = embedRes?.body?.value || "";
	assert.equal(embedBody.includes("innerHTML"), false, "embed-js must not contain innerHTML");
	assert.equal(embedBody.includes("document.body"), false, "embed-js must stay scoped to its container");
	assert.equal(embedBody.includes("isSafeUrl"), true, "embed-js must enforce isSafeUrl");

	// Verify MCP upsert rejects javascript: URLs
	await assert.rejects(
		() =>
			plugin.routes["mcp-upsert-visual"].handler(
				{
					input: {
						title: "XSS Test",
						section: "slide",
						pages: [{ imageUrl: "javascript:alert(1)", caption: "bad" }],
					},
				},
				{ kv: { set: async () => {} } },
			),
		/http\(s\)/i,
	);
});
