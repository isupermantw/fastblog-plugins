import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES_DIR = path.resolve(__dirname, "..", "packages");

const require = createRequire("E:\\fastblog-workspace\\scripts\\video-studio\\package.json");
const { chromium } = require("playwright");

export const PLUGIN_MEDIA_SPECS = {
	"countdown-gif": {
		title: "Countdown GIF & Evergreen Timer",
		tagline: "Zero-permission animated GIF89a email timers & 302 deadline redirects",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "⏱️",
		accent: "#10b981",
		bg2: "#064e3b",
	},
	"ad-inserter-lite": {
		title: "Ad Inserter Lite",
		tagline: "Top, mid-article & bottom ad slots with desktop/mobile targeting",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "📢",
		accent: "#f59e0b",
		bg2: "#78350f",
	},
	"fastblog-i18n-byok": {
		title: "AI Multilingual Translator (BYOK)",
		tagline: "Lossless PortableText AST translation via your own OpenAI API key",
		badge: "api.openai.com Only · 8 Locales · 6 MCP Tools",
		emoji: "🌐",
		accent: "#6366f1",
		bg2: "#312e81",
	},
	"video-gallery-publitio": {
		title: "Video Gallery (Publit.io BYOK)",
		tagline: "1-click Publit.io folder sync, signed uploads & 1-line video wall",
		badge: "api.publit.io Only · 8 Locales · 4 MCP Tools",
		emoji: "🎬",
		accent: "#0ea5e9",
		bg2: "#0c4a6e",
	},
	"contact-form-byok": {
		title: "Contact Form & Inbox (Emailit BYOK)",
		tagline: "8-locale auto-localized form, Turnstile anti-spam & safe CSV inbox",
		badge: "Emailit + Turnstile · 8 Locales · 5 MCP Tools",
		emoji: "📬",
		accent: "#14b8a6",
		bg2: "#134e4a",
	},
	"newsletter-emailit-byok": {
		title: "Newsletter & Broadcasts (BYOK)",
		tagline: "Double opt-in signup embed, KV subscribers & RFC 8058 broadcasts",
		badge: "api.emailit.com Only · 8 Locales · 5 MCP Tools",
		emoji: "✉️",
		accent: "#8b5cf6",
		bg2: "#4c1d95",
	},
	"wp-migrator-lite": {
		title: "WP Migrator Lite (WXR to EmDash)",
		tagline: "Zero-network WordPress XML importer to PortableText + 301 CSV",
		badge: "Zero Network · 8 Locales · 3 MCP Tools",
		emoji: "🚚",
		accent: "#38bdf8",
		bg2: "#0c4a6e",
	},
	"evergreen-webinar-lite": {
		title: "Evergreen Webinar Lite",
		tagline: "Automated registration gate, video watch room & timed CTA reveal",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "🎥",
		accent: "#f43f5e",
		bg2: "#881337",
	},
	"digital-store-lite": {
		title: "Digital Store Lite",
		tagline: "Zero-fee product catalog for Stripe, Gumroad & external payment links",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "🛍️",
		accent: "#f59e0b",
		bg2: "#78350f",
	},
	"course-lms-lite": {
		title: "Course LMS Lite",
		tagline: "Interactive mini-course video player with local completion progress bar",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "🎓",
		accent: "#6366f1",
		bg2: "#312e81",
	},
	"customer-tier-lite": {
		title: "Customer Tier & VIP Ledger Lite",
		tagline: "Auto VIP / Gold / Silver / Bronze segmentation & formula-safe CSV",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "👑",
		accent: "#0ea5e9",
		bg2: "#0c4a6e",
	},
	"page-builder-lite": {
		title: "Page Builder Lite",
		tagline: "High-conversion landing page presets, gradient themes & 375px mobile-safe embeds",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "🎨",
		accent: "#38bdf8",
		bg2: "#1e3a8a",
	},
	"booking-lite": {
		title: "Booking Lite",
		tagline: "Zero-permission 1-on-1 appointment scheduling, 375px mobile embeds & instant .ics",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "📅",
		accent: "#14b8a6",
		bg2: "#134e4a",
	},
	"visual-hub-lite": {
		title: "Visual Hub Lite",
		tagline: "Interactive showcase for NotebookLM infographics, comics & 16:9 slide decks",
		badge: "0 Permissions · 8 Locales · 4 MCP Tools",
		emoji: "🖼️",
		accent: "#38bdf8",
		bg2: "#0c4a6e",
	},
	"skills-hub-lite": {
		title: "Skills Hub & Emailit Gate Lite",
		tagline: "6-line frosted blur gate, Emailit Verify spam shield & 72h HMAC unlock links",
		badge: "Emailit BYOK · 8 Locales · 5 MCP Tools",
		emoji: "🧰",
		accent: "#10b981",
		bg2: "#064e3b",
	},
	"contracts-lite": {
		title: "Contract E-Sign & Proposals Lite",
		tagline: "5 templates, accountless signing portal, Respond notes & SHA-256 certificates",
		badge: "Emailit BYOK · 8 Locales · 5 MCP Tools",
		emoji: "✍️",
		accent: "#3b82f6",
		bg2: "#1e3a8a",
	},
};

const onlyArg = process.argv.find((a) => a.startsWith("--only="));
const targets = onlyArg
	? onlyArg.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean)
	: Object.keys(PLUGIN_MEDIA_SPECS);

const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	for (const slug of targets) {
		const spec = PLUGIN_MEDIA_SPECS[slug];
		if (!spec) continue;
		const outDir = path.join(PACKAGES_DIR, slug, "images");
		fs.mkdirSync(outDir, { recursive: true });

		// 1. Icon 256x256 PNG
		await page.setViewportSize({ width: 256, height: 256 });
		await page.setContent(`<!doctype html><html><body style="margin:0;width:256px;height:256px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#0f172a 0%,${spec.bg2} 100%);font-family:Segoe UI Emoji,Apple Color Emoji,Inter,sans-serif"><div style="width:210px;height:210px;border-radius:44px;background:rgba(255,255,255,0.08);border:3px solid ${spec.accent};display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 16px 40px rgba(0,0,0,.4)"><div style="font-size:96px;line-height:1">${spec.emoji}</div><div style="margin-top:12px;font-size:15px;font-weight:800;letter-spacing:.08em;color:#fff;font-family:Inter,system-ui,sans-serif">FASTBLOG</div></div></body></html>`);
		await page.screenshot({ path: path.join(outDir, "icon.png"), type: "png" });

		// 2. Banner 1280x720 PNG (EmDash accepts PNG/JPEG/WebP <= 1 MiB)
		await page.setViewportSize({ width: 1280, height: 720 });
		await page.setContent(`<!doctype html><html><body style="margin:0;width:1280px;height:720px;background:radial-gradient(circle at 85% 20%,${spec.bg2} 0%,#0f172a 65%);color:#fff;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;display:flex;align-items:center;padding:72px 84px;box-sizing:border-box;position:relative;overflow:hidden"><div style="position:absolute;right:-80px;bottom:-80px;width:420px;height:420px;border-radius:999px;background:${spec.accent};opacity:.14;filter:blur(40px)"></div><div style="max-width:860px;z-index:2"><div style="display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid ${spec.accent};font-size:16px;font-weight:700;color:#e2e8f0;margin-bottom:26px"><span>MIT Open-Source EmDash Sandbox Plugin</span><span style="color:${spec.accent}">●</span><span>@plugins.fastblog.cc/${slug}</span></div><h1 style="margin:0 0 22px;font-size:62px;line-height:1.1;font-weight:900;letter-spacing:-.03em">${spec.title}</h1><p style="margin:0 0 34px;font-size:26px;line-height:1.45;color:#cbd5e1">${spec.tagline}</p><div style="display:flex;gap:14px;align-items:center"><span style="padding:12px 22px;border-radius:12px;background:${spec.accent};color:#0f172a;font-size:18px;font-weight:800">${spec.badge}</span><span style="padding:12px 20px;border-radius:12px;background:rgba(255,255,255,0.08);color:#f8fafc;font-size:18px;font-weight:600">🎬 8-Locale Video Guide Included</span></div></div><div style="margin-left:auto;width:210px;height:210px;border-radius:42px;background:rgba(255,255,255,0.06);border:3px solid ${spec.accent};display:flex;align-items:center;justify-content:center;font-size:108px;z-index:2;flex-shrink:0">${spec.emoji}</div></body></html>`);
		await page.screenshot({ path: path.join(outDir, "banner.png"), type: "png" });

		console.log(`✔ Generated icon.png & banner.png for ${slug}`);
	}
} finally {
	await browser.close();
}
