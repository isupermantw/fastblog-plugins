import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import plugin, {
	BUILTIN_LITE_TEMPLATES,
	isAllowedEmailSyntax,
	renderContractBodyText,
	signContractToken,
	verifyContractToken,
} from "../dist/plugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeMemoryCtx() {
	const kvMap = new Map();
	const settingsMap = new Map([
		["siteOrigin", "https://example.com"],
		["partyACompany", "Superman Advisory Ltd."],
		["partyASigner", "Eric Tung"],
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

test("built-in templates, variable interpolation, and disposable email blocking", () => {
	assert.equal(BUILTIN_LITE_TEMPLATES.length, 5);
	const body = renderContractBodyText("consulting", {
		contractTitle: "AI Funnel Advisory",
		partyACompany: "Superman Advisory",
		partyASigner: "Eric Tung",
		partyBName: "Claire",
		partyBEmail: "claire@example.com",
		amount: "NT$ 80,000",
		effectiveDate: "2027-01-01",
	});
	assert.ok(body.includes("Superman Advisory"));
	assert.ok(body.includes("AI Funnel Advisory"));
	assert.ok(body.includes("NT$ 80,000"));
	assert.equal(isAllowedEmailSyntax("spam@mailinator.com").ok, false);
	assert.equal(isAllowedEmailSyntax("not-an-email").ok, false);
	assert.equal(isAllowedEmailSyntax("buyer@gmail.com").ok, true);
});

test("HMAC token verification rejects tampered tokens and full contract lifecycle succeeds", async () => {
	const secret = "test_secret_at_least_24_chars_long";
	const tok = await signContractToken(secret, "CT-20270101-0001", "buyer@gmail.com");
	const verified = await verifyContractToken(secret, tok);
	assert.equal(verified?.contractNo, "CT-20270101-0001");
	assert.equal(await verifyContractToken(secret, `${tok.slice(0, -4)}ffff`), null);

	const ctx = makeMemoryCtx();
	const created = await plugin.routes["mcp-create-contract"].handler(
		{
			input: {
				title: "<script>alert(1)</script> Advisory",
				templateSlug: "consulting",
				partyBName: "Claire Lin",
				partyBEmail: "claire@gmail.com",
				amount: "NT$ 65,000",
			},
		},
		ctx,
	);
	assert.equal(created.ok, true);
	assert.ok(created.portalPath.includes("token="));
	const portalToken = new URL(`https://example.com${created.portalPath}`).searchParams.get("token");

	// Portal escapes XSS and loads cleanly
	const portalRes = await plugin.routes["public-portal"].handler(
		{ request: { url: `https://example.com${created.portalPath}`, headers: new Headers() } },
		ctx,
	);
	assert.equal(portalRes.status, 200);
	assert.ok(!portalRes.body.value.includes("<script>alert(1)</script>"));
	assert.ok(portalRes.body.value.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));

	// Respond question
	const respondRes = await plugin.routes["public-respond"].handler(
		{
			input: { token: portalToken, kind: "question", message: "Can we split into 2 milestones?" },
			request: { headers: new Headers({ "cf-connecting-ip": "203.0.113.10" }) },
		},
		ctx,
	);
	assert.equal(respondRes.ok, true);

	// Sign with consent + name -> produces SHA-256 certificate
	const signRes = await plugin.routes["public-sign"].handler(
		{
			input: { token: portalToken, consent: true, signedByName: "Claire Lin" },
			request: { headers: new Headers({ "cf-connecting-ip": "203.0.113.10", "user-agent": "QA-Agent" }) },
		},
		ctx,
	);
	assert.equal(signRes.ok, true);
	assert.equal(signRes.certificateSha256.length, 64);

	const certRes = await plugin.routes["public-certificate"].handler(
		{ request: { url: `https://example.com${signRes.certificateUrl}` } },
		ctx,
	);
	assert.equal(certRes.status, 200);
	assert.ok(certRes.body.value.includes(signRes.certificateSha256));

	const mcpCert = await plugin.routes["mcp-get-certificate"].handler(
		{ input: { contractNo: created.contractNo } },
		ctx,
	);
	assert.equal(mcpCert.status, "signed");
	assert.equal(mcpCert.responds.length, 1);
});

test("8-locale parity, zero stray CJK in English UI, and RFC 0001 manifest alignment", async () => {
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
		["create_contract", "delete_contract", "get_contract_certificate", "list_contracts", "list_templates"],
	);
});
