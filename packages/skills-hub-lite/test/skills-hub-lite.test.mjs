import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import plugin, { computeSha256Hex, sanitizeSlug, sliceSkillPreview, verifyEmailRisk } from "../dist/plugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeMemoryCtx() {
	const kvMap = new Map();
	const settingsMap = new Map([
		["siteOrigin", "https://example.com"],
		["verifyStrictness", "strict"],
		["recommendedUrl", "https://isuperman.tw/shop/skill-setup-service"],
		["recommendedLabel", "Get Skill Setup Service"],
	]);
	return {
		kv: {
			async get(k) {
				return kvMap.has(k) ? kvMap.get(k) : null;
			},
			async set(k, v) {
				kvMap.set(k, v);
			},
			async delete(k) {
				kvMap.delete(k);
			},
			async list(prefix = "") {
				const out = [];
				for (const [key, value] of kvMap.entries()) {
					if (key.startsWith(prefix)) out.push({ key, value });
				}
				return out;
			},
		},
		settings: {
			async get(k) {
				return settingsMap.get(k);
			},
		},
	};
}

test("sliceSkillPreview truncates at line 6 and computeSha256Hex is deterministic", async () => {
	assert.equal(sanitizeSlug("  Threads Viral! 2026 "), "threads-viral-2026");
	const sample = Array.from({ length: 10 }, (_, i) => `Line ${i + 1}`).join("\n");
	const preview = sliceSkillPreview(sample, 6);
	assert.equal(preview.totalLines, 10);
	assert.equal(preview.hiddenCount, 4);
	assert.equal(preview.visible.split("\n").length, 6);
	const h1 = await computeSha256Hex(sample);
	const h2 = await computeSha256Hex(sample);
	assert.equal(h1.length, 64);
	assert.equal(h1, h2);
});

test("Emailit Verify risk checks block disposable and invalid domains", async () => {
	const bad1 = await verifyEmailRisk("test@mailinator.com", {});
	assert.equal(bad1.allowed, false);
	assert.equal(bad1.reason, "disposable_domain");

	const bad2 = await verifyEmailRisk("not-an-email", {});
	assert.equal(bad2.allowed, false);

	const good = await verifyEmailRisk("creator@gmail.com", {});
	assert.equal(good.allowed, true);
});

test("full request -> disposable block -> HMAC unlock -> anti-inflation counter", async () => {
	const ctx = makeMemoryCtx();
	const up = await plugin.routes["mcp-upsert-skill"].handler(
		{
			input: {
				slug: "test-skill",
				title: "Test Skill",
				platform: "muse",
				skillMdContent: "1\n2\n3\n4\n5\n6\n7\n8\n9\n10",
			},
		},
		ctx,
	);
	assert.equal(up.ok, true);
	assert.equal(up.skill.lineCount, 10);

	const blockedRes = await plugin.routes["public-request"].handler(
		{ input: { slug: "test-skill", email: "spam@yopmail.com" }, request: { url: "https://example.com" } },
		ctx,
	);
	assert.equal(blockedRes.status, 400);

	const okRes = await plugin.routes["public-request"].handler(
		{ input: { slug: "test-skill", email: "buyer@gmail.com" }, request: { url: "https://example.com" } },
		ctx,
	);
	assert.equal(okRes.ok, true);
	assert.ok(okRes.previewUnlockUrl.includes("token="));

	const unlock1 = await plugin.routes["public-unlock"].handler(
		{ request: { url: `https://example.com${okRes.previewUnlockUrl}` } },
		ctx,
	);
	assert.equal(unlock1.status, 200);
	assert.ok(unlock1.body.value.includes("isuperman.tw/shop/skill-setup-service"));

	const unlock2 = await plugin.routes["public-unlock"].handler(
		{ request: { url: `https://example.com${okRes.previewUnlockUrl}` } },
		ctx,
	);
	assert.equal(unlock2.status, 200);

	const stats = await plugin.routes["mcp-get-stats"].handler({ input: {} }, ctx);
	assert.equal(stats.publishedSkills, 1);
	assert.equal(stats.totalUniqueUnlocks, 1);
	assert.equal(stats.blockedCount, 1);
});

test("8-locale parity and zero stray CJK in English admin render", async () => {
	const i18nSrc = fs.readFileSync(path.join(__dirname, "../src/i18n-messages.ts"), "utf8");
	for (const loc of ["ZH_TW", "ZH_CN", "EN", "JA", "KO", "ES", "FR", "DE"]) {
		assert.ok(i18nSrc.includes(`const ${loc}:`), `Missing locale dictionary: ${loc}`);
	}
	const ctx = makeMemoryCtx();
	const res = await plugin.routes.admin.handler({ input: { type: "page_load" }, ui: { locale: "en" } }, ctx);
	const serialized = JSON.stringify(res.blocks).replace(/繁體中文|简体中文|日本語|한국어/g, "");
	assert.ok(!/[\u4e00-\u9fff]/.test(serialized), "English UI render must not contain CJK");

	const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../dist/manifest.json"), "utf8"));
	assert.deepEqual(manifest.capabilities, ["network:request"]);
	assert.deepEqual(manifest.allowedHosts, ["api.emailit.com"]);
	assert.deepEqual(
		(manifest.mcp?.tools || []).map((t) => t.name).sort(),
		["delete_skill", "get_stats", "list_leads", "list_skills", "upsert_skill"],
	);
});
