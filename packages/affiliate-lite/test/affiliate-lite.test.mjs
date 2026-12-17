import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import plugin, { calculateTaiwanPayoutTax, sanitizeCode } from "../dist/plugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeMemoryCtx() {
	const kvMap = new Map();
	const settingsMap = new Map([
		["siteOrigin", "https://example.com"],
		["defaultCommissionPct", 20],
		["cookieDays", 30],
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

test("sanitizeCode and Taiwan payout tax boundary accuracy", () => {
	assert.equal(sanitizeCode("  Eric_KOL! 2026 "), "eric_kol-2026");

	const r19999 = calculateTaiwanPayoutTax({ grossTwd: 19999, profileType: "tw_individual" });
	assert.equal(r19999.incomeTaxTwd, 0);
	assert.equal(r19999.nhiPremiumTwd, 0);
	assert.equal(r19999.netPayoutTwd, 19999);

	const r20000 = calculateTaiwanPayoutTax({ grossTwd: 20000, profileType: "tw_individual" });
	assert.equal(r20000.incomeTaxTwd, 0);
	assert.equal(r20000.nhiPremiumTwd, 422);
	assert.equal(r20000.netPayoutTwd, 19578);

	const r25000 = calculateTaiwanPayoutTax({ grossTwd: 25000, profileType: "tw_individual" });
	assert.equal(r25000.incomeTaxTwd, 2500);
	assert.equal(r25000.nhiPremiumTwd, 528);
	assert.equal(r25000.netPayoutTwd, 21972);

	const rUnion = calculateTaiwanPayoutTax({ grossTwd: 25000, profileType: "tw_individual", unionExempt: true });
	assert.equal(rUnion.incomeTaxTwd, 2500);
	assert.equal(rUnion.nhiPremiumTwd, 0);
	assert.equal(rUnion.netPayoutTwd, 22500);

	const rComp = calculateTaiwanPayoutTax({ grossTwd: 25000, profileType: "tw_company" });
	assert.equal(rComp.netPayoutTwd, 25000);

	const rNonRes = calculateTaiwanPayoutTax({ grossTwd: 10000, profileType: "non_resident" });
	assert.equal(rNonRes.incomeTaxTwd, 2000);
	assert.equal(rNonRes.netPayoutTwd, 8000);
});

test("MCP partner CRUD, public click tracking, and embed-js route work end-to-end", async () => {
	const ctx = makeMemoryCtx();
	const up = await plugin.routes["mcp-upsert-partner"].handler(
		{ input: { code: "eric-kol", name: "Eric KOL", commissionRatePct: 25, targetPath: "/shop" } },
		ctx,
	);
	assert.equal(up.ok, true);
	assert.equal(up.trackingUrl, "https://example.com/shop?ref=eric-kol");

	const track = await plugin.routes["public-track"].handler(
		{ request: new Request("https://example.com/_emdash/api/plugins/affiliate-lite/public-track?ref=eric-kol") },
		ctx,
	);
	assert.equal(track.tracked, true);
	assert.equal(track.clicks, 1);

	const list = await plugin.routes["mcp-list-partners"].handler({ input: {} }, ctx);
	assert.equal(list.items.length, 1);
	assert.equal(list.items[0].clicks, 1);

	const taxRes = await plugin.routes["mcp-calculate-tax"].handler(
		{ input: { grossTwd: 30000, profileType: "tw_individual", unionExempt: true } },
		ctx,
	);
	assert.equal(taxRes.calculation.netPayoutTwd, 27000);

	const embed = await plugin.routes["embed-js"].handler({}, ctx);
	assert.equal(embed.status, 200);
	assert.ok(embed.body.value.includes("em_aff_ref"));

	const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../dist/manifest.json"), "utf8"));
	assert.deepEqual(manifest.capabilities, []);
	assert.deepEqual(manifest.allowedHosts, []);
	assert.deepEqual(
		(manifest.mcp?.tools || []).map((t) => t.name).sort(),
		["calculate_payout_tax", "delete_partner", "list_partners", "upsert_partner"],
	);
});
