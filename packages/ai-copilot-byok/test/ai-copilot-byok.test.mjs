import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { COPILOT_BYOK_MESSAGES } from "../src/i18n-messages.ts";
import plugin, {
	buildMcpConnectGuide,
	callOpenAiByok,
	COPILOT_BYOK_PLAYBOOKS,
} from "../dist/plugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

test("8-locale dictionary has 100% key parity and zero CJK in English", () => {
	const locales = ["zh-TW", "zh-CN", "en", "ja", "ko", "es", "fr", "de"];
	const baseKeys = Object.keys(COPILOT_BYOK_MESSAGES["zh-TW"]).sort();
	for (const loc of locales) {
		assert.deepEqual(Object.keys(COPILOT_BYOK_MESSAGES[loc]).sort(), baseKeys, `Key mismatch in ${loc}`);
	}
	for (const k of baseKeys) {
		assert.equal(/[\u4e00-\u9fff]/.test(COPILOT_BYOK_MESSAGES.en[k]), false, `English ${k} has CJK`);
	}
});

test("buildMcpConnectGuide returns valid EmDash MCP & OAuth URLs and Cursor JSON", () => {
	const g = buildMcpConnectGuide("https://demo.example.com/");
	assert.equal(g.mcpUrl, "https://demo.example.com/_emdash/api/mcp");
	assert.equal(g.oauthDiscoveryUrl, "https://demo.example.com/.well-known/oauth-authorization-server/_emdash");
	assert.ok(g.cursorJson.includes("https://demo.example.com/_emdash/api/mcp"));
});

test("callOpenAiByok sends request strictly to api.openai.com and returns assistant content", async () => {
	let capturedUrl = "";
	const reply = await callOpenAiByok({
		apiKey: "sk-test-byok",
		model: "gpt-6-luna",
		prompt: "Audit my posts",
		postsContext: [{ id: "1", title: "Hello EmDash", slug: "hello", status: "published" }],
		fetchImpl: async (url) => {
			capturedUrl = String(url);
			return new Response(
				JSON.stringify({ choices: [{ message: { content: "Looks great!" } }] }),
				{ status: 200, headers: { "Content-Type": "application/json" } },
			);
		},
	});
	assert.equal(capturedUrl, "https://api.openai.com/v1/chat/completions");
	assert.equal(reply, "Looks great!");
	assert.ok(COPILOT_BYOK_PLAYBOOKS.length >= 4);
});

test("MIT sandbox manifest strictly enforces least privilege and zero Pro coupling", () => {
	const manifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "emdash-plugin.jsonc"), "utf8"));
	const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, "dist", "manifest.json"), "utf8"));
	assert.equal(manifest.license, "MIT");
	assert.deepEqual(manifest.allowedHosts, ["api.openai.com"]);
	assert.equal(builtManifest.mcp.tools.length, 4);
});
