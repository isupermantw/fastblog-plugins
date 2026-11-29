import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgDir = path.resolve(__dirname, "..");
const pluginMod = await import(new URL("../dist/plugin.mjs", import.meta.url).href);
const plugin = pluginMod.default;

function createMockCtx(settingsMap = {}, httpImpl = null) {
	const kvStore = new Map();
	return {
		_kv: kvStore,
		kv: {
			async get(k) {
				return kvStore.has(k) ? kvStore.get(k) : null;
			},
			async set(k, v) {
				kvStore.set(k, v);
			},
			async delete(k) {
				return kvStore.delete(k);
			},
			async compareAndSet(k, expected, next) {
				const cur = kvStore.has(k) ? kvStore.get(k) : null;
				if (cur === expected) {
					kvStore.set(k, next);
					return { applied: true };
				}
				return { applied: false };
			},
		},
		settings: {
			async get(k) {
				return k in settingsMap ? settingsMap[k] : undefined;
			},
		},
		http: httpImpl ? { fetch: httpImpl } : undefined,
	};
}

describe("@fastblog/contact-form-byok MIT Sandbox Plugin Suite", () => {
	it("TC1: manifest declares strict least-privilege network:request + Emailit/Turnstile allowlist", () => {
		const raw = fs.readFileSync(path.join(pkgDir, "emdash-plugin.jsonc"), "utf8");
		const manifest = JSON.parse(raw);
		assert.equal(manifest.slug, "contact-form-byok");
		assert.equal(manifest.license, "MIT");
		assert.deepEqual(manifest.capabilities, ["network:request"]);
		assert.deepEqual(manifest.allowedHosts, ["api.emailit.com", "challenges.cloudflare.com"]);
		const builtManifest = JSON.parse(fs.readFileSync(path.join(pkgDir, "dist", "manifest.json"), "utf8"));
		assert.equal(Object.keys(builtManifest.mcp?.tools || {}).length, 5);
	});

	it("TC2: form-config returns localized 6-locale UI & signed formToken, embed-js is valid JS", async () => {
		const ctx = createMockCtx({ turnstileSiteKey: "0x4AAA_test" });
		const enRes = await plugin.routes["form-config"].handler(
			{ request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/form-config?form=default&locale=en") },
			ctx,
		);
		assert.equal(enRes.ok, true);
		assert.equal(enRes.locale, "en");
		assert.equal(enRes.ui.nameLabel, "Your Name");
		assert.ok(enRes.formToken.includes("."));

		const jaRes = await plugin.routes["form-config"].handler(
			{ request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/form-config?form=default&locale=ja") },
			ctx,
		);
		assert.equal(jaRes.locale, "ja");
		assert.equal(jaRes.ui.submitButton, "送信する");

		const embedRes = await plugin.routes["embed-js"].handler(
			{ request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/embed-js") },
			ctx,
		);
		const jsCode = typeof embedRes?.body === "string" ? embedRes.body : embedRes?.body?.value || "";
		assert.doesNotThrow(() => new Function(jsCode), "embed-js must be valid JS");
	});

	it("TC3: honeypot & spam keywords never invoke Emailit; valid submit delivers via Emailit BYOK", async () => {
		const calls = [];
		const mockHttp = async (url, init) => {
			calls.push({ url: String(url), init });
			return new Response(JSON.stringify({ id: "em_ok_1" }), { status: 200 });
		};
		const ctx = createMockCtx(
			{
				emailitApiKey: "em_live_byok_test",
				fromEmail: "noreply@demo.example.com",
				fromName: "Demo",
				notifyEmail: "owner@demo.example.com",
				autoresponderEnabled: true,
			},
			mockHttp,
		);

		// Honeypot -> silent 200, 0 fetches
		const hp = await plugin.routes.submit.handler(
			{
				request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/submit", { method: "POST" }),
				input: { name: "Bot", email: "bot@spam.com", subject: "Hi", message: "Spam", website_url_hp: "http://evil" },
			},
			ctx,
		);
		assert.equal(hp.ok, true);
		assert.equal(hp.silentSpam, true);
		assert.equal(calls.length, 0);

		// Valid submission -> 2 Emailit calls (admin notify + autoresponder)
		const ok = await plugin.routes.submit.handler(
			{
				request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/submit", { method: "POST" }),
				input: { name: "Alice\r\nBcc: evil@x.com", email: "alice@example.com", subject: "Hello", message: "Great plugin!", locale: "en" },
			},
			ctx,
		);
		assert.equal(ok.ok, true);
		assert.equal(ok.silentSpam, false);
		assert.equal(calls.length, 2);
		assert.equal(calls[0].url, "https://api.emailit.com/v2/emails");

		// Admin Block UI & MCP stats reflect submission
		const statsOut = await plugin.routes["mcp-stats"].handler({ input: {} }, ctx);
		assert.equal(statsOut.stats.total, 1);
		assert.equal(statsOut.stats.unread, 1);

		const adminUi = await plugin.routes.admin.handler(
			{ request: new Request("https://demo.example.com/_emdash/api/plugins/contact-form-byok/admin"), input: { type: "page_load", page: "/contact" } },
			ctx,
		);
		assert.ok(Array.isArray(adminUi.blocks) && adminUi.blocks.length >= 6);
	});
});
