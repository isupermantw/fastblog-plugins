/**
 * Pure zero-dependency contact form core (`#contact-core` MIT Sandbox edition).
 * Shared algorithms with FastBlog native `fastblog-contact`:
 * - CR/LF email header injection stripping
 * - CSV formula injection defense
 * - Input validation
 * - Stateless HMAC-SHA256 form load tokens (min 2.5s human submit guard)
 * - Cloudflare Turnstile 4-assertion verification
 * - Heuristic spam scoring
 */

export const MIN_HUMAN_SUBMIT_MS = 2500;
export const MAX_LOAD_TOKEN_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const CONTACT_STATUSES = ["unread", "read", "replied", "spam", "archived"] as const;
export type ContactSubmissionStatus = (typeof CONTACT_STATUSES)[number];

const EMAIL_BASIC_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const URL_IN_TEXT_RE = /https?:\/\/[^\s<>"']+/gi;

export function stripEmailHeaderCrLf(raw: unknown, maxLen = 180): string {
	return String(raw ?? "")
		.replace(/[\r\n\0]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, maxLen);
}

export function escapeContactHtml(raw: unknown): string {
	return String(raw ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

export function escapeCsvCell(raw: unknown): string {
	let val = String(raw ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
	if (CSV_FORMULA_PREFIX_RE.test(val)) {
		val = `'${val}`;
	}
	if (/[",\n]/.test(val)) {
		return `"${val.replace(/"/g, '""')}"`;
	}
	return val;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
	const lines = [headers.map((h) => escapeCsvCell(h)).join(",")];
	for (const row of rows) {
		lines.push(row.map((cell) => escapeCsvCell(cell)).join(","));
	}
	return `\uFEFF${lines.join("\r\n")}`;
}

export interface ValidatedContactPayload {
	name: string;
	email: string;
	subject: string;
	message: string;
}

export function validateContactSubmission(input: Record<string, unknown>): {
	ok: boolean;
	errors: Record<string, string>;
	normalized: ValidatedContactPayload;
} {
	const errors: Record<string, string> = {};
	const name = stripEmailHeaderCrLf(input?.name, 80);
	if (!name) errors.name = "REQUIRED";

	const email = stripEmailHeaderCrLf(input?.email, 254).toLowerCase();
	if (!email) errors.email = "REQUIRED";
	else if (!EMAIL_BASIC_RE.test(email)) errors.email = "INVALID_EMAIL";

	const subject = stripEmailHeaderCrLf(input?.subject, 160) || "New Contact Message";

	const message = String(input?.message ?? "")
		.replace(/\0/g, "")
		.replace(/\r\n/g, "\n")
		.trim();
	if (!message) errors.message = "REQUIRED";
	else if (message.length > 4000) errors.message = "TOO_LONG";

	return {
		ok: Object.keys(errors).length === 0,
		errors,
		normalized: {
			name,
			email,
			subject,
			message: message.slice(0, 4000),
		},
	};
}

export async function contactHmacSha256Hex(message: string, secret: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey(
		"raw",
		enc.encode(String(secret || "")),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(String(message || "")));
	return Array.from(new Uint8Array(sig))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

export async function createContactLoadToken(
	formSlug: string,
	secret: string,
	nowMs = Date.now(),
): Promise<string> {
	const ts = Math.floor(Number(nowMs) || Date.now());
	const sig = await contactHmacSha256Hex(`contact_load:${formSlug}:${ts}`, secret);
	return `${ts}.${sig}`;
}

export async function verifyContactLoadToken(
	token: string,
	formSlug: string,
	secret: string,
	nowMs = Date.now(),
): Promise<{ ok: boolean; reason: string; ageMs: number }> {
	const clean = String(token || "").trim();
	const dot = clean.indexOf(".");
	if (dot <= 0) return { ok: false, reason: "malformed_token", ageMs: -1 };
	const ts = Number(clean.slice(0, dot));
	const sig = clean.slice(dot + 1);
	if (!Number.isFinite(ts) || !/^[a-f0-9]{64}$/i.test(sig)) {
		return { ok: false, reason: "malformed_token", ageMs: -1 };
	}
	const expected = await contactHmacSha256Hex(`contact_load:${formSlug}:${ts}`, secret);
	if (!constantTimeEqual(sig.toLowerCase(), expected)) {
		return { ok: false, reason: "invalid_signature", ageMs: -1 };
	}
	const ageMs = nowMs - ts;
	if (ageMs < MIN_HUMAN_SUBMIT_MS) return { ok: false, reason: "submitted_too_fast", ageMs };
	if (ageMs > MAX_LOAD_TOKEN_AGE_MS) return { ok: false, reason: "token_expired", ageMs };
	return { ok: true, reason: "ok", ageMs };
}

export function evaluateTurnstileSiteverify(
	data: Record<string, unknown> | null,
	{ expectedHost = "", expectedAction = "contact" } = {},
): { ok: boolean; code: string } {
	if (!data || data.success !== true) {
		const errs = Array.isArray(data?.["error-codes"]) ? (data["error-codes"] as string[]) : [];
		return { ok: false, code: String(errs[0] || "TURNSTILE_FAILED") };
	}
	if (expectedHost) {
		const host = String(data.hostname || "").trim().toLowerCase();
		if (host && host !== expectedHost.trim().toLowerCase()) {
			return { ok: false, code: "TURNSTILE_HOSTNAME_MISMATCH" };
		}
	}
	if (expectedAction) {
		const act = String(data.action || "").trim();
		if (act && act !== expectedAction) {
			return { ok: false, code: "TURNSTILE_ACTION_MISMATCH" };
		}
	}
	return { ok: true, code: "ok" };
}

export function scoreContactSpam({
	subject = "",
	message = "",
	blockedKeywords = [],
	threshold = 50,
}: {
	subject?: string;
	message?: string;
	blockedKeywords?: string[];
	threshold?: number;
}): { score: number; isSpam: boolean; reasons: string[] } {
	let score = 0;
	const reasons: string[] = [];
	const combined = `${subject}\n${message}`;
	const lower = combined.toLowerCase();

	const urls = combined.match(URL_IN_TEXT_RE) || [];
	if (urls.length >= 3) {
		score += 35;
		reasons.push(`excessive_urls:${urls.length}`);
	} else if (urls.length === 2) {
		score += 15;
		reasons.push("multiple_urls:2");
	}
	if (/<\s*(?:script|iframe|a\s+href)/i.test(combined) || /\[url=/i.test(combined)) {
		score += 40;
		reasons.push("html_or_bbcode_links");
	}
	for (const kw of blockedKeywords) {
		const clean = String(kw || "").trim().toLowerCase();
		if (clean && lower.includes(clean)) {
			score += 50;
			reasons.push(`keyword:${clean.slice(0, 24)}`);
			break;
		}
	}
	return { score: Math.min(100, score), isSpam: score >= threshold, reasons };
}
