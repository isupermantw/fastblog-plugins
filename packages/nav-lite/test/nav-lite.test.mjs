import test from "node:test";
import assert from "node:assert/strict";
import { buildLiteEmbedJs, sanitizeLiteUrl } from "../dist/plugin.mjs";

test("nav-lite unit & security suite", async (t) => {
	await t.test("blocks javascript: and protocol-relative URLs", () => {
		assert.equal(sanitizeLiteUrl("javascript:alert(1)"), null);
		assert.equal(sanitizeLiteUrl("//evil.com/x"), null);
		assert.equal(sanitizeLiteUrl("/#pricing"), "/#pricing");
		assert.equal(sanitizeLiteUrl("https://fastblog.cc/"), "https://fastblog.cc/");
	});

	await t.test("renders drop-in responsive embed JS with mobile hamburger drawer", () => {
		const js = buildLiteEmbedJs(
			[{ id: "nav_1", label: "Pricing", url: "/#pricing", badge: "HOT" }],
			{ brandName: "FastBlog", accentColor: "#4f46e5", ctaLabel: "Try Free", ctaUrl: "/shop", sticky: true },
		);
		assert.ok(js.includes("fbn-lite-bar"));
		assert.ok(js.includes("fbn-lite-burger"));
		assert.ok(js.includes("fbn-lite-drawer"));
		assert.ok(js.includes("Pricing"));
	});
});
