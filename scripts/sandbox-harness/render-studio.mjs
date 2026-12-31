import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES_DIR = path.resolve(__dirname, "..", "..", "packages");

const PLUGIN_DEMO_SEEDS = {
	"countdown-gif": {
		label: "Countdown GIF & Evergreen Timer",
		settings: {
			siteOrigin: "http://127.0.0.1:4399",
			defaultStyle: "dark",
			defaultLayout: "card",
			defaultExpiredPreset: "expired_en",
		},
		kv: {
			"ui:locale": "en",
			"ui:last_preview_id": "bf-flash-sale",
			"timer:bf-flash-sale": {
				id: "bf-flash-sale",
				name: "Black Friday Flash Sale",
				mode: "fixed",
				endAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
				activeUrl: "https://fastblog.cc/shop",
				expiredUrl: "https://fastblog.cc/plugins",
				style: "dark",
				layout: "card",
				expiredPreset: "expired_en",
				createdAt: "2026-12-01T08:00:00.000Z",
				updatedAt: "2026-12-04T08:00:00.000Z",
			},
			"timer:welcome-72h": {
				id: "welcome-72h",
				name: "Welcome Sequence 72h Evergreen",
				mode: "evergreen",
				durationMinutes: 4320,
				activeUrl: "https://fastblog.cc/shop?offer=welcome",
				expiredUrl: "https://fastblog.cc/shop",
				style: "emerald",
				layout: "pill",
				expiredPreset: "closed_en",
				createdAt: "2026-12-02T09:00:00.000Z",
				updatedAt: "2026-12-04T07:30:00.000Z",
			},
			"timer:vip-launch": {
				id: "vip-launch",
				name: "VIP Early-Bird Launch",
				mode: "fixed",
				endAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
				activeUrl: "https://fastblog.cc/vip",
				expiredUrl: "https://fastblog.cc/waitlist",
				style: "gold",
				layout: "card",
				expiredPreset: "ended_en",
				createdAt: "2026-12-03T10:00:00.000Z",
				updatedAt: "2026-12-04T07:00:00.000Z",
			},
		},
	},
	"ad-inserter-lite": {
		label: "Ad Inserter Lite",
		settings: {
			siteOrigin: "http://127.0.0.1:4399",
			articleSelector: "article, main",
		},
		kv: {
			"ui:locale": "en",
			"slot:hero-sponsor": {
				id: "hero-sponsor",
				name: "Top Article Sponsor Banner",
				position: "top",
				paragraphIndex: 1,
				device: "all",
				html: '<div style="padding:16px 20px;border-radius:12px;background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;display:flex;justify-content:space-between;align-items:center"><div><strong style="font-size:15px">FastBlog Pro — Managed EmDash Hosting</strong><div style="font-size:13px;color:#cbd5e1">Launch 11 Native Plugins on Cloudflare Workers in 60 seconds.</div></div><a href="https://fastblog.cc" style="padding:8px 14px;border-radius:8px;background:#10b981;color:#fff;text-decoration:none;font-weight:600;font-size:13px">Learn More →</a></div>',
				enabled: true,
				updatedAt: "2026-12-04T08:00:00.000Z",
			},
			"slot:mid-article-cta": {
				id: "mid-article-cta",
				name: "After Paragraph 2 Newsletter Promo",
				position: "after_paragraph",
				paragraphIndex: 2,
				device: "desktop",
				html: '<div style="padding:14px 18px;border:1px solid #cbd5e1;border-left:4px solid #10b981;border-radius:8px;background:#f8fafc;font-size:14px"><strong>Sponsor Spotlight:</strong> Host & stream HD course videos on Publit.io with zero bandwidth surprises.</div>',
				enabled: true,
				updatedAt: "2026-12-04T07:45:00.000Z",
			},
			"slot:mobile-sticky-footer": {
				id: "mobile-sticky-footer",
				name: "Mobile Bottom Offer Card",
				position: "bottom",
				paragraphIndex: 1,
				device: "mobile",
				html: '<div style="padding:12px 16px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13px;font-weight:600">📱 Mobile Special: Claim 20% off Creator Starter Kit</div>',
				enabled: true,
				updatedAt: "2026-12-04T07:30:00.000Z",
			},
		},
	},
	"fastblog-i18n-byok": {
		label: "AI Multilingual Translator (OpenAI BYOK)",
		settings: {
			openaiApiKey: "sk-demo-encrypted-key",
			model: "gpt-6-luna",
			sourceLocale: "en",
			targetLocales: "zh-TW,ja,ko,es,fr,de",
			tone: "natural",
			autoPublish: false,
		},
		kv: {
			"ui:locale": "en",
			"glossary:emdash": { id: "emdash", sourceTerm: "EmDash", targetTerm: "EmDash", lockExact: true },
			"glossary:fastblog": { id: "fastblog", sourceTerm: "FastBlog", targetTerm: "FastBlog", lockExact: true },
		},
	},
	"video-gallery-publitio": {
		label: "Video Gallery (Publit.io BYOK)",
		settings: { publitioApiKey: "demo-key", publitioApiSecret: "demo-secret", siteOrigin: "http://127.0.0.1:4399" },
		kv: { "ui:locale": "en" },
	},
	"contact-form-byok": {
		label: "Contact Form & Inbox (Emailit BYOK)",
		settings: { emailitApiKey: "em_demo", fromEmail: "hello@example.com", notifyEmail: "admin@example.com", siteOrigin: "http://127.0.0.1:4399" },
		kv: { "ui:locale": "en" },
	},
	"newsletter-emailit-byok": {
		label: "Newsletter & Broadcasts (Emailit BYOK)",
		settings: { emailitApiKey: "em_demo", fromEmail: "news@example.com", fromName: "FastBlog Digest", doubleOptIn: true, siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"sub:alex@example.com": { email: "alex@example.com", name: "Alex Chen", status: "active", createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:05:00.000Z" },
			"sub:maya@example.com": { email: "maya@example.com", name: "Maya Lin", status: "active", createdAt: "2026-12-02T11:00:00.000Z", updatedAt: "2026-12-02T11:02:00.000Z" },
			"sub:kenji@example.com": { email: "kenji@example.com", name: "Kenji Sato", status: "pending", createdAt: "2026-12-03T12:00:00.000Z", updatedAt: "2026-12-03T12:00:00.000Z" },
		},
	},
	"wp-migrator-lite": {
		label: "WP Migrator Lite",
		settings: { targetCollection: "posts", defaultStatus: "draft" },
		kv: {
			"ui:locale": "en",
			import_history: [
				{ at: "2026-12-04T08:15:00.000Z", mode: "dryrun", found: 18, imported: 0, skipped: 0 },
				{ at: "2026-12-04T08:20:00.000Z", mode: "import", found: 18, imported: 16, skipped: 2 },
			],
			last_redirect_csv: "old_path,new_path\n/2025/hello-world/,/posts/hello-world\n/2025/seo-checklist/,/posts/seo-checklist",
		},
	},
	"evergreen-webinar-lite": {
		label: "Evergreen Webinar Lite",
		settings: { siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"webinar:launch-in-15m": {
				slug: "launch-in-15m",
				title: "Launch Your Serverless AI Blog in 15 Minutes",
				videoUrl: "https://media.publit.io/file/demo-webinar.mp4",
				ctaDelayMinutes: 10,
				ctaLabel: "Claim Creator Bundle (30% Off)",
				ctaUrl: "https://fastblog.cc/shop",
				updatedAt: "2026-12-04T08:00:00.000Z",
			},
			"reg:launch-in-15m:sarah@example.com": { slug: "launch-in-15m", email: "sarah@example.com", name: "Sarah Lee", registeredAt: "2026-12-04T08:10:00.000Z" },
		},
	},
	"digital-store-lite": {
		label: "Digital Store Lite",
		settings: { defaultCurrency: "USD", siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"prod:creator-starter-kit": {
				slug: "creator-starter-kit",
				title: "EmDash Creator Starter Kit",
				price: 49,
				currency: "USD",
				checkoutUrl: "https://buy.stripe.com/demo_starter",
				coverUrl: "",
				description: "12 ready-to-use PortableText templates + SEO checklist.",
				ctaLabel: "Buy Now",
				updatedAt: "2026-12-04T08:00:00.000Z",
			},
			"prod:mcp-automation-pack": {
				slug: "mcp-automation-pack",
				title: "AI MCP Automation Playbook",
				price: 79,
				currency: "USD",
				checkoutUrl: "https://gumroad.com/l/demo_mcp",
				coverUrl: "",
				description: "Connect Claude & Cursor to automate publishing workflows.",
				ctaLabel: "Get Instant Access",
				updatedAt: "2026-12-04T07:30:00.000Z",
			},
		},
	},
	"course-lms-lite": {
		label: "Course LMS Lite",
		settings: { siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"course:emdash-quickstart": {
				slug: "emdash-quickstart",
				title: "EmDash Serverless Quickstart Bootcamp",
				description: "3 concise hands-on lessons to ship your edge CMS.",
				lessons: [
					{ id: "l-1", title: "Lesson 1: Installing Sandboxed Plugins", videoUrl: "https://media.publit.io/file/lesson1.mp4" },
					{ id: "l-2", title: "Lesson 2: 8-Locale Content & SEO Setup", videoUrl: "https://media.publit.io/file/lesson2.mp4" },
					{ id: "l-3", title: "Lesson 3: Connecting AI MCP Agents", videoUrl: "https://media.publit.io/file/lesson3.mp4" },
				],
				updatedAt: "2026-12-04T08:00:00.000Z",
			},
		},
	},
	"customer-tier-lite": {
		label: "Customer Tier & VIP Ledger Lite",
		settings: { vipThreshold: 500, goldThreshold: 200, silverThreshold: 50 },
		kv: {
			"ui:locale": "en",
			"cust:elena@example.com": { email: "elena@example.com", name: "Elena Rivera", totalSpend: 840, orderCount: 5, tier: "VIP", lastNote: "Annual Pro + Workshop", updatedAt: "2026-12-04T08:00:00.000Z" },
			"cust:david@example.com": { email: "david@example.com", name: "David Wu", totalSpend: 290, orderCount: 3, tier: "Gold", lastNote: "MCP Playbook", updatedAt: "2026-12-03T15:00:00.000Z" },
			"cust:hana@example.com": { email: "hana@example.com", name: "Hana Kim", totalSpend: 98, orderCount: 2, tier: "Silver", lastNote: "Creator Starter Kit", updatedAt: "2026-12-02T11:00:00.000Z" },
		},
	},
	"page-builder-lite": {
		label: "Page Builder Lite",
		settings: { siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"page:pro-launch-sales": {
				slug: "pro-launch-sales",
				title: "Launch High-Converting Landing Pages in 60 Seconds",
				subtitle: "Edge-native, zero-bloat landing pages engineered for 375px mobile perfection and instant Cloudflare delivery.",
				ctaLabel: "Get Instant Access →",
				ctaUrl: "https://fastblog.cc/shop",
				theme: "ocean",
				cards: [
					{ id: "c-1", title: "⚡ Zero-CLS Edge Speed", description: "Renders in milliseconds with zero external stylesheet bloat or layout shifts." },
					{ id: "c-2", title: "📱 375px Mobile-First Grid", description: "Auto-fit responsive cards guarantee zero horizontal overflow on every phone." },
					{ id: "c-3", title: "🤖 4 Native MCP Tools", description: "Let Claude or AI agents create, update, and embed landing pages automatically." },
				],
				updatedAt: "2026-12-05T08:00:00.000Z",
			},
			"page:free-playbook-lead": {
				slug: "free-playbook-lead",
				title: "Download the 2026 EmDash Growth Playbook",
				subtitle: "Discover the exact 5-step funnel architecture used by high-growth independent creators on Cloudflare Edge.",
				ctaLabel: "Send Me the Free Playbook",
				ctaUrl: "https://fastblog.cc/plugins",
				theme: "emerald",
				cards: [
					{ id: "c-1", title: "📘 42-Page Actionable Blueprint", description: "Step-by-step checklists covering SEO, newsletter funnels, and digital product launches." },
					{ id: "c-2", title: "🎯 Proven Copywriting Formulas", description: "High-converting Hero, Proof, and CTA headline templates ready to copy." },
					{ id: "c-3", title: "🔒 100% Privacy-First", description: "Zero third-party trackers, zero external permissions, pure EmDash Sandbox KV." },
				],
				updatedAt: "2026-12-05T07:30:00.000Z",
			},
		},
	},
	"visual-hub-lite": {
		label: "Visual Hub Lite",
		settings: { siteOrigin: "http://127.0.0.1:4399" },
		kv: {
			"ui:locale": "en",
			"visual:notebooklm-seo-deck": {
				slug: "notebooklm-seo-deck",
				title: "NotebookLM Slide Deck: 2026 Visual SEO Workflow",
				section: "slide",
				summary: "Interactive 16:9 slide deck demonstrating how visual summaries turn into structured search traffic.",
				downloadUrl: "https://fastblog.cc/plugins",
				pages: [
					{
						imageUrl: "https://isuperman.tw/_emdash/api/media/file/ai-gen-202612-8cdddf0f284c41e3.jpg",
						caption: "Slide 1: Why Visual Knowledge Hubs Win Google Search & Discover",
					},
					{
						imageUrl: "https://isuperman.tw/_emdash/api/media/file/ai-gen-202612-e6b51be30789427c.jpg",
						caption: "Slide 2: Turning Slide Decks into Structured Text + Lead Magnets",
					},
				],
				updatedAt: "2026-12-14T12:00:00.000Z",
			},
			"visual:ai-meeting-comic": {
				slug: "ai-meeting-comic",
				title: "Knowledge Comic: AI Meeting Assistant Playbook",
				section: "comic",
				summary: "Read in vertical strip or single-page comic mode with click-to-zoom HD panels.",
				downloadUrl: "https://fastblog.cc/plugins",
				pages: [
					{
						imageUrl: "https://isuperman.tw/_emdash/api/media/file/ai-gen-202612-e6b51be30789427c.jpg",
						caption: "Panel 1: Capturing every action item without manual notes",
					},
				],
				updatedAt: "2026-12-14T11:30:00.000Z",
			},
		},
	},
	"affiliate-lite": {
		label: "Affiliate & Referral Tracker Lite",
		settings: {
			siteOrigin: "http://127.0.0.1:4399",
			defaultCommissionPct: 20,
			cookieDays: 30,
		},
		kv: {
			"ui:locale": "en",
			"partner:eric-kol": {
				code: "eric-kol",
				name: "Eric KOL Partner",
				commissionRatePct: 20,
				targetPath: "/shop",
				clicks: 148,
				updatedAt: "2026-12-17T08:00:00.000Z",
			},
			"partner:vip-ambassador": {
				code: "vip-ambassador",
				name: "VIP Buyer Ambassador",
				commissionRatePct: 25,
				targetPath: "/courses",
				clicks: 86,
				updatedAt: "2026-12-17T07:30:00.000Z",
			},
			"last_tax_calc": {
				profileType: "tw_individual",
				grossTwd: 25000,
				incomeTaxTwd: 2500,
				nhiPremiumTwd: 528,
				netPayoutTwd: 21972,
				requiresAnnualSlip: true,
				note: "9A Individual (10% Tax + 2.11% NHI)",
			},
		},
	},
	"skills-hub-lite": {
		label: "Skills Hub & Emailit Gate Lite",
		settings: {
			siteOrigin: "http://127.0.0.1:4399",
			verifyStrictness: "strict",
			recommendedUrl: "https://isuperman.tw/shop/skill-setup-service",
			recommendedLabel: "Get Done-For-You Skill Setup ->",
		},
		kv: {
			"ui:locale": "en",
			"stats:blocked_count": 14,
			"skill:threads-hook-skill": {
				slug: "threads-hook-skill",
				title: "Threads Viral Hook Generator Skill",
				category: "Threads",
				platform: "claude",
				demoVideoUrl: "",
				skillMdContent: "# Threads Viral Hook Generator\n## Goal\nWrite high-retention 5-post Threads sequences.\n## Inputs\n- Topic & audience pain point\n- Optional CTA resource URL\n## Execution Steps\n1. Draft 3 curiosity-gap openers under 45 chars.\n2. Format concise proof bullets with zero fluff.\n3. Place resource CTA cleanly in reply #1.",
				lineCount: 10,
				sha256Hash: "8c4b9e217a10d5f4a8e31b2c9901f23a77bc551290aa11bb22cc33dd44ee55ff",
				unlockCount: 128,
				updatedAt: "2026-12-27T08:00:00.000Z",
			},
			"skill:geo-seo-audit-skill": {
				slug: "geo-seo-audit-skill",
				title: "GEO AI Search Audit Checklist Skill",
				category: "SEO",
				platform: "muse",
				demoVideoUrl: "",
				skillMdContent: "# GEO AI Search Audit\n## Goal\nCheck llms.txt, JSON-LD, and AI crawler directives.\n## Checklist\n1. Verify HTTP 200 on /llms.txt and sitemap.xml.\n2. Confirm VideoObject and HowTo structured data.\n3. Audit robots.txt for PerplexityBot and GPTBot.\n4. Output prioritized entity-richness fixes.",
				lineCount: 8,
				sha256Hash: "4f2a7c9012de3344ab11cd22ef339012bb44556677889900aabbccddeeff1122",
				unlockCount: 86,
				updatedAt: "2026-12-27T07:30:00.000Z",
			},
			"lead:threads-hook-skill:alex@gmail.com": {
				id: "threads-hook-skill:alex@gmail.com",
				email: "alex@gmail.com",
				skillSlug: "threads-hook-skill",
				status: "verified",
				verifyReason: "emailit_valid",
				createdAt: "2026-12-27T08:05:00.000Z",
				verifiedAt: "2026-12-27T08:06:00.000Z",
			},
			"lead:threads-hook-skill:bot@mailinator.com": {
				id: "threads-hook-skill:bot@mailinator.com",
				email: "bot@mailinator.com",
				skillSlug: "threads-hook-skill",
				status: "blocked",
				verifyReason: "disposable_domain",
				createdAt: "2026-12-27T08:10:00.000Z",
				verifiedAt: "",
			},
		},
	},
	"contracts-lite": {
		label: "Contract E-Sign & Proposals Lite",
		settings: {
			siteOrigin: "http://127.0.0.1:4399",
			partyACompany: "Superman Advisory Co.",
			partyASigner: "Eric Tung",
		},
		kv: {
			"ui:locale": "en",
			"stats:seq": 2,
			"contract:CT-20270101-0001": {
				contractNo: "CT-20270101-0001",
				title: "AI Business Accelerator Consulting Retainer",
				templateSlug: "consulting",
				partyACompany: "Superman Advisory Co.",
				partyASigner: "Eric Tung",
				partyBName: "Claire Lin",
				partyBEmail: "claire.lin@example.com",
				amount: "NT$ 150,000",
				effectiveDate: "2027-01-01",
				renderedBody: "This Consulting Agreement is entered into between Superman Advisory Co. (Eric Tung) and Claire Lin.",
				status: "signed",
				signedByName: "Claire Lin",
				signedIp: "203.0.113.45",
				signedUserAgent: "Chrome/131",
				signedAt: "2027-01-01T08:30:00.000Z",
				certificateSha256: "9b1e7c4420a1f8d23b4c5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b",
				createdAt: "2027-01-01T08:00:00.000Z",
				updatedAt: "2027-01-01T08:30:00.000Z",
			},
			"contract:CT-20270101-0002": {
				contractNo: "CT-20270101-0002",
				title: "Mutual NDA — AI Funnel Integration",
				templateSlug: "nda",
				partyACompany: "Superman Advisory Co.",
				partyASigner: "Eric Tung",
				partyBName: "Marcus Wu",
				partyBEmail: "marcus.wu@example.com",
				amount: "Mutual Confidentiality",
				effectiveDate: "2027-01-01",
				renderedBody: "Mutual Confidentiality Agreement between Superman Advisory Co. and Marcus Wu.",
				status: "sent",
				signedByName: "",
				signedIp: "",
				signedUserAgent: "",
				signedAt: "",
				certificateSha256: "",
				createdAt: "2027-01-01T08:40:00.000Z",
				updatedAt: "2027-01-01T08:40:00.000Z",
			},
			"respond:CT-20270101-0002_demo": {
				id: "CT-20270101-0002_demo",
				contractNo: "CT-20270101-0002",
				kind: "question",
				message: "Can we list the project codename cleanly in Clause 1?",
				clientIp: "203.0.113.78",
				createdAt: "2027-01-01T08:45:00.000Z",
			},
		},
	},
};

const instances = new Map();

async function getPluginInstance(slug) {
	if (instances.has(slug)) return instances.get(slug);
	const pluginPath = path.join(PACKAGES_DIR, slug, "dist", "plugin.mjs");
	const mod = await import(pathToFileURL(pluginPath).href);
	const plugin = mod.default;
	const seed = PLUGIN_DEMO_SEEDS[slug] || { label: slug, settings: {}, kv: { "ui:locale": "en" } };
	const kvMap = new Map(Object.entries(structuredClone(seed.kv || {})));
	const settingsMap = new Map(Object.entries(structuredClone(seed.settings || {})));
	const ctx = {
		kv: {
			async get(k) { return kvMap.has(k) ? kvMap.get(k) : null; },
			async set(k, v) { kvMap.set(k, v); },
			async delete(k) { kvMap.delete(k); },
			async compareAndSet(k, expected, next) {
				const cur = kvMap.has(k) ? kvMap.get(k) : null;
				if (cur === expected) { kvMap.set(k, next); return { applied: true }; }
				return { applied: false };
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
			async get(k) { return settingsMap.get(k); },
		},
		content: {
			async list() { return { items: [] }; },
			async create(_c, data) { return { id: `demo-${Date.now()}`, ...data }; },
		},
		url: (p) => `http://127.0.0.1:4399${p}`,
		log: { info: () => {}, warn: () => {}, error: () => {} },
	};
	if (plugin?.hooks?.["plugin:install"]) {
		await plugin.hooks["plugin:install"]({}, ctx).catch(() => {});
	}
	const inst = { slug, label: seed.label || slug, plugin, ctx };
	instances.set(slug, inst);
	return inst;
}

function esc(s) {
	return String(s ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function renderElementHtml(el) {
	if (!el || typeof el !== "object") return "";
	if (el.type === "button") {
		const cls = el.style === "primary" ? "btn btn-primary" : el.style === "danger" ? "btn btn-danger" : "btn btn-secondary";
		return `<button type="button" class="${cls}" data-action-id="${esc(el.action_id)}" data-value="${esc(el.value ?? "")}">${esc(el.label)}</button>`;
	}
	if (el.type === "link") {
		const href = el.target?.kind === "external" ? el.target.url : "#";
		const cls = el.appearance === "primary" ? "btn btn-primary" : "btn btn-secondary";
		return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(el.label)}</a>`;
	}
	if (el.type === "menu") {
		const opts = (el.items || []).map((it) => `<option value="${esc(it.value)}">${esc(it.label)}</option>`).join("");
		return `<select class="menu-select" data-menu-action="${esc(el.action_id)}" aria-label="${esc(el.label)}"><option value="" selected disabled>${esc(el.label)}</option>${opts}</select>`;
	}
	if (el.type === "text_input") {
		const input = el.multiline
			? `<textarea name="${esc(el.action_id)}" rows="3" placeholder="${esc(el.placeholder || "")}">${esc(el.initial_value || "")}</textarea>`
			: `<input type="text" name="${esc(el.action_id)}" value="${esc(el.initial_value || "")}" placeholder="${esc(el.placeholder || "")}" />`;
		return `<label class="field"><span class="field-label">${esc(el.label)}</span>${input}</label>`;
	}
	if (el.type === "number_input") {
		return `<label class="field"><span class="field-label">${esc(el.label)}</span><input type="number" name="${esc(el.action_id)}" value="${esc(el.initial_value ?? "")}" /></label>`;
	}
	if (el.type === "select") {
		const opts = (el.options || []).map((o) => `<option value="${esc(o.value)}"${o.value === el.initial_value ? " selected" : ""}>${esc(o.label)}</option>`).join("");
		return `<label class="field"><span class="field-label">${esc(el.label)}</span><select name="${esc(el.action_id)}">${opts}</select></label>`;
	}
	if (el.type === "toggle") {
		return `<label class="toggle-field"><input type="checkbox" name="${esc(el.action_id)}"${el.initial_value ? " checked" : ""} /><span>${esc(el.label)}</span></label>`;
	}
	return "";
}

function renderBlocksHtml(blockList) {
	return (blockList || []).map((b) => {
		if (!b || typeof b !== "object") return "";
		switch (b.type) {
			case "header":
				return `<h2 class="bk-header">${esc(b.text)}</h2>`;
			case "section": {
				const md = esc(b.text || "").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
				const acc = b.accessory ? `<div class="bk-accessory">${renderElementHtml(b.accessory)}</div>` : "";
				return `<div class="bk-section"><div class="bk-section-text">${md}</div>${acc}</div>`;
			}
			case "context":
				return `<p class="bk-context">${esc(b.text || (Array.isArray(b.elements) ? b.elements.map((e) => e.text).join(" ") : ""))}</p>`;
			case "divider":
				return `<hr class="bk-divider" />`;
			case "stats":
				return `<div class="bk-stats">${(b.items || []).map((it) => `<div class="stat-card"><div class="stat-label">${esc(it.label)}</div><div class="stat-value">${esc(it.value)}</div>${it.description ? `<div class="stat-desc">${esc(it.description)}</div>` : ""}</div>`).join("")}</div>`;
			case "banner":
				return `<div class="bk-banner ${b.variant === "alert" ? "bk-banner-alert" : ""}" id="${esc(b.block_id || "")}"><div class="bk-banner-title">${esc(b.title)}</div><div class="bk-banner-desc">${esc(b.description || "")}</div></div>`;
			case "meter": {
				const pct = b.max ? Math.round(((b.value || 0) / b.max) * 100) : 0;
				return `<div class="bk-meter"><div class="bk-meter-top"><span>${esc(b.label)}</span><span>${esc(b.custom_value || `${pct}%`)}</span></div><div class="bk-meter-bar"><div class="bk-meter-fill" style="width:${pct}%"></div></div></div>`;
			}
			case "fields":
				return `<div class="bk-fields">${(b.items || []).map((f) => `<div class="bk-field-item"><div class="bk-field-k">${esc(f.label)}</div><div class="bk-field-v">${esc(f.value)}</div></div>`).join("")}</div>`;
			case "actions":
				return `<div class="bk-actions" id="${esc(b.block_id || "")}">${(b.elements || []).map(renderElementHtml).join("")}</div>`;
			case "accordion":
				return `<details class="bk-accordion" id="${esc(b.block_id || "")}"${b.default_open ? " open" : ""}><summary>${esc(b.label)}</summary><div class="bk-accordion-body">${renderBlocksHtml(b.blocks)}</div></details>`;
			case "code":
				return `<pre class="bk-code"><code>${esc(b.code || "")}</code></pre>`;
			case "form":
				return `<form class="bk-form" data-form-action="${esc(b.submit?.action_id || "")}">${(b.fields || []).map(renderElementHtml).join("")}<div class="bk-form-foot"><button type="submit" class="btn btn-primary">${esc(b.submit?.label || "Save")}</button></div></form>`;
			case "table": {
				const cols = b.columns || [];
				const rows = b.rows || [];
				if (!rows.length) return `<div class="bk-empty-table">${esc(b.empty_text || "No items.")}</div>`;
				const ths = cols.map((c) => `<th>${esc(c.label)}</th>`).join("");
				const trs = rows.map((r) => `<tr>${cols.map((c) => {
					const v = r[c.key];
					if (c.format === "element") return `<td>${renderElementHtml(v)}</td>`;
					if (c.format === "badge") return `<td><span class="badge">${esc(v)}</span></td>`;
					return `<td>${esc(v)}</td>`;
				}).join("")}</tr>`).join("");
				return `<div class="bk-table-wrap"><table class="bk-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
			}
			case "tabs": {
				const tabs = b.tabs || [];
				return `<div class="bk-tabs">${tabs.map((tb, idx) => `<div class="bk-tab-panel"><div class="bk-tab-title">${idx + 1}. ${esc(tb.label)}</div>${renderBlocksHtml(tb.blocks)}</div>`).join("")}</div>`;
			}
			case "empty":
				return `<div class="bk-empty"><h3>${esc(b.title)}</h3><p>${esc(b.description || "")}</p><div class="bk-actions">${(b.actions || []).map(renderElementHtml).join("")}</div></div>`;
			default:
				return "";
		}
	}).join("\n");
}

function renderAdminShell(slug, label, blockRes) {
	const toastHtml = blockRes?.toast
		? `<div class="toast toast-${esc(blockRes.toast.type || "info")}">${esc(blockRes.toast.message)}</div>`
		: "";
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(label)} — EmDash Admin</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh}
  .sidebar{width:230px;background:#0f172a;color:#cbd5e1;padding:20px 14px;flex-shrink:0;display:flex;flex-direction:column;gap:6px}
  .brand{font-size:16px;font-weight:800;color:#fff;padding:6px 10px 16px;border-bottom:1px solid #1e293b;margin-bottom:8px;display:flex;align-items:center;gap:8px}
  .brand-dot{width:10px;height:10px;border-radius:999px;background:#10b981;display:inline-block}
  .nav-item{padding:9px 12px;border-radius:8px;font-size:13px;color:#94a3b8;text-decoration:none;display:block}
  .nav-item.active{background:#1e293b;color:#fff;font-weight:600}
  .main{flex:1;display:flex;flex-direction:column;min-width:0}
  .topbar{height:56px;background:#fff;border-bottom:1px solid #e2e8f0;padding:0 28px;display:flex;align-items:center;justify-content:space-between}
  .crumbs{font-size:13px;color:#64748b}
  .crumbs strong{color:#0f172a}
  .pill{font-size:12px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;padding:4px 10px;border-radius:999px;font-weight:600}
  .content{max-width:980px;width:100%;margin:0 auto;padding:24px 28px 60px;display:flex;flex-direction:column;gap:14px}
  .bk-header{margin:6px 0 0;font-size:21px;font-weight:800;letter-spacing:-.02em;color:#0f172a}
  .bk-section{display:flex;justify-content:space-between;align-items:center;gap:16px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 18px}
  .bk-section-text{font-size:14px;color:#334155;line-height:1.5}
  .bk-context{margin:0;font-size:13px;color:#64748b}
  .bk-divider{border:none;border-top:1px solid #e2e8f0;margin:6px 0}
  .bk-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
  .stat-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px}
  .stat-label{font-size:12px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:.03em}
  .stat-value{font-size:24px;font-weight:800;color:#0f172a;margin-top:4px}
  .stat-desc{font-size:12px;color:#64748b;margin-top:2px}
  .bk-accordion{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}
  .bk-accordion summary{padding:13px 18px;font-weight:700;font-size:14px;cursor:pointer;background:#f8fafc;color:#0f172a}
  .bk-accordion-body{padding:16px 18px;display:flex;flex-direction:column;gap:12px}
  .bk-meter-top{display:flex;justify-content:space-between;font-size:12px;font-weight:600;color:#475569;margin-bottom:6px}
  .bk-meter-bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden}
  .bk-meter-fill{height:100%;background:linear-gradient(90deg,#10b981,#059669)}
  .bk-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
  .bk-field-item{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px}
  .bk-field-k{font-size:13px;font-weight:700;color:#0f172a}
  .bk-field-v{font-size:12px;color:#475569;margin-top:4px;line-height:1.45}
  .bk-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .bk-banner{background:#eff6ff;border:1px solid #bfdbfe;border-left:4px solid #2563eb;border-radius:10px;padding:14px 16px}
  .bk-banner-alert{background:#fef2f2;border-color:#fecaca;border-left-color:#dc2626}
  .bk-banner-title{font-weight:700;font-size:14px;color:#0f172a}
  .bk-banner-desc{font-size:13px;color:#334155;margin-top:4px;line-height:1.5}
  .bk-code{margin:0;background:#0f172a;color:#e2e8f0;padding:14px 16px;border-radius:10px;font-size:12.5px;overflow-x:auto;line-height:1.55}
  .bk-form{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .field{display:flex;flex-direction:column;gap:5px}
  .field-label{font-size:12px;font-weight:700;color:#334155}
  .field input,.field select,.field textarea{padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-family:inherit}
  .toggle-field{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;grid-column:span 2}
  .bk-form-foot{grid-column:span 2;display:flex;justify-content:flex-end;margin-top:4px}
  .bk-table-wrap{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow-x:auto;max-width:100%}
  .bk-table{width:100%;border-collapse:collapse;font-size:13px}
  .bk-table th{text-align:left;padding:11px 14px;background:#f8fafc;color:#475569;font-weight:700;border-bottom:1px solid #e2e8f0}
  .bk-table td{padding:11px 14px;border-bottom:1px solid #f1f5f9;color:#0f172a}
  .badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;background:#eef2ff;color:#4338ca}
  .btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;border:1px solid transparent}
  .btn-primary{background:#0f172a;color:#fff}
  .btn-secondary{background:#fff;color:#0f172a;border-color:#cbd5e1}
  .btn-danger{background:#fee2e2;color:#b91c1c;border-color:#fecaca}
  .menu-select{padding:7px 11px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:13px;font-weight:600;color:#0f172a;cursor:pointer}
  .toast{padding:11px 16px;border-radius:10px;font-size:13px;font-weight:600;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0}
  .toast-error{background:#fef2f2;color:#991b1b;border-color:#fecaca}
  @media (max-width:768px){
    body{flex-direction:column}
    .sidebar{width:100%;flex-direction:row;flex-wrap:wrap;padding:12px 14px;align-items:center}
    .brand{border-bottom:none;padding:4px 8px 4px 0;margin-bottom:0;margin-right:auto}
    .topbar{padding:0 16px}
    .content{padding:16px 14px 48px}
    .bk-section{flex-direction:column;align-items:flex-start}
    .bk-form{grid-template-columns:1fr}
    .toggle-field,.bk-form-foot{grid-column:span 1}
  }
</style>
</head>
<body>
  <aside class="sidebar">
    <div class="brand"><span class="brand-dot"></span>EmDash Sandbox</div>
    <a class="nav-item" href="/admin/${esc(slug)}">Dashboard</a>
    <a class="nav-item active" href="/admin/${esc(slug)}">${esc(label)}</a>
    <a class="nav-item" href="/preview/${esc(slug)}">Frontend Embed Preview</a>
  </aside>
  <div class="main">
    <header class="topbar">
      <div class="crumbs">Plugins / <strong>@plugins.fastblog.cc/${esc(slug)}</strong></div>
      <span class="pill">MIT Sandbox · Isolated</span>
    </header>
    <main class="content" id="studio-root">
      ${toastHtml}
      ${renderBlocksHtml(blockRes?.blocks)}
    </main>
  </div>
<script>
  async function dispatch(payload) {
    const res = await fetch('/api/admin/${esc(slug)}', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const html = await res.text();
    document.open(); document.write(html); document.close();
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action-id]');
    if (!btn) return;
    dispatch({ type: 'block_action', action_id: btn.dataset.actionId, value: btn.dataset.value || '' });
  });
  document.addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-menu-action]');
    if (!sel || !sel.value) return;
    dispatch({ type: 'block_action', action_id: sel.dataset.menuAction, value: sel.value });
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-form-action]');
    if (!form) return;
    e.preventDefault();
    const values = {};
    for (const el of form.elements) {
      if (!el.name) continue;
      values[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    dispatch({ type: 'form_submit', action_id: form.dataset.formAction, values });
  });
</script>
</body>
</html>`;
}

function renderFrontendPreview(slug) {
	if (slug === "ad-inserter-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Ad Inserter Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:40px 20px;color:#0f172a}article{max-width:760px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:36px 40px;line-height:1.75}h1{margin-top:0;font-size:28px}</style></head><body><article><h1>How Serverless Blogs Achieve 99/100 Core Web Vitals</h1><p>Running your CMS on Cloudflare Workers eliminates origin cold-boot latency and delivers static HTML directly from the global edge.</p><p>With EmDash Sandboxed Plugins, you can monetize articles using capability-scoped ad slots without bloating your JavaScript bundle.</p><p>Every banner below and above is injected dynamically by Ad Inserter Lite with zero permissions required.</p></article><script src="/_emdash/api/plugins/ad-inserter-lite/embed-js" defer></script></body></html>`;
	}
	if (slug === "page-builder-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Page Builder Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f1f5f9;margin:0;padding:36px 24px;color:#0f172a}.wrap{max-width:1040px;margin:0 auto}</style></head><body><div class="wrap"><div data-emdash-page="pro-launch-sales"></div></div><script src="/_emdash/api/plugins/page-builder-lite/embed-js" defer></script></body></html>`;
	}
	if (slug === "visual-hub-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Visual Hub Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#020617;margin:0;padding:28px 20px;color:#f8fafc}.wrap{max-width:960px;margin:0 auto}</style></head><body><div class="wrap"><div data-emdash-visual="notebooklm-seo-deck"></div></div><script src="/_emdash/api/plugins/visual-hub-lite/embed-js" defer></script></body></html>`;
	}
	if (slug === "affiliate-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Affiliate &amp; Referral Tracker Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:48px 24px;color:#0f172a}.wrap{max-width:880px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:32px;box-shadow:0 12px 32px rgba(15,23,42,.06)}h1{margin:0 0 8px;font-size:24px}p.sub{margin:0 0 22px;color:#475569;font-size:14px;line-height:1.6}</style></head><body><div class="wrap"><h1>Partner Program &amp; First-Party Referral Tracking</h1><p class="sub">Embedded via 1-line deferred script with zero external permissions. Visiting any page with <code>?ref=eric-kol</code> sets a 30-day first-party cookie and increments partner clicks inside isolated Plugin KV.</p><div data-emdash-affiliate-banner data-rate="20" data-days="30"></div></div><script src="/_emdash/api/plugins/affiliate-lite/embed-js" defer></script></body></html>`;
	}
	if (slug === "skills-hub-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Skills Hub &amp; Emailit Gate Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:40px 24px;color:#0f172a}.wrap{max-width:960px;margin:0 auto}h1{margin:0 0 8px;font-size:26px}p.sub{margin:0 0 20px;color:#475569;font-size:14px;line-height:1.6}</style></head><body><div class="wrap"><h1>Free AI Skills Vault (6-Line Blur Gate + Emailit Verify)</h1><p class="sub">Embedded via 1-line deferred script. Displays public 6-line snapshots with SHA-256 hashes, blocks disposable emails via Emailit Verify, and delivers 72h HMAC-signed unlock pages.</p><div data-emdash-skills="all"></div></div><script src="/_emdash/api/plugins/skills-hub-lite/embed-js" defer></script></body></html>`;
	}
	if (slug === "contracts-lite") {
		return `<!doctype html><html><head><meta charset="utf-8"><title>Contract E-Sign &amp; Proposals Lite — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:40px 24px;color:#0f172a}.wrap{max-width:920px;margin:0 auto}h1{margin:0 0 8px;font-size:26px}p.sub{margin:0 0 20px;color:#475569;font-size:14px;line-height:1.6}</style></head><body><div class="wrap"><h1>Active Proposals &amp; Accountless E-Signature Cards</h1><p class="sub">Embedded via 1-line deferred script. Displays commercial agreements with Party A details, fee summaries, and SHA-256 audit status.</p><div data-emdash-contract="default"></div></div><script src="/_emdash/api/plugins/contracts-lite/embed-js" defer></script></body></html>`;
	}
	return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(slug)} — Frontend Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:48px 24px;color:#0f172a}.card{max-width:760px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;text-align:center}</style></head><body><div class="card"><h2>Live Frontend Embed — ${esc(slug)}</h2><div data-emdash-store="default" data-emdash-newsletter="default" data-emdash-webinar="launch-in-15m" data-emdash-course="emdash-quickstart"></div></div><script src="/_emdash/api/plugins/${esc(slug)}/embed-js" defer></script></body></html>`;
}

const CLI_SLUG = (process.argv.find((a) => a.startsWith("--slug=")) || "").slice("--slug=".length).trim();
const CLI_PORT = Number((process.argv.find((a) => a.startsWith("--port=")) || "").slice("--port=".length).trim() || 0);
const PORT = CLI_PORT || Number(process.env.HARNESS_PORT || 4399);

const server = http.createServer(async (req, res) => {
	try {
		const urlObj = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
		const p = (urlObj.pathname === "/" && CLI_SLUG) ? `/admin/${CLI_SLUG}` : urlObj.pathname;

		if (p.startsWith("/admin/")) {
			const slug = p.slice("/admin/".length).replace(/\/+$/, "");
			const inst = await getPluginInstance(slug);
			const blockRes = await inst.plugin.routes.admin.handler(
				{ input: { type: "page_load" }, request: { url: urlObj.toString(), method: "POST" }, ui: { locale: "en" } },
				inst.ctx,
			);
			res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
			res.end(renderAdminShell(slug, inst.label, blockRes));
			return;
		}

		if (p.startsWith("/api/admin/") && req.method === "POST") {
			const slug = p.slice("/api/admin/".length).replace(/\/+$/, "");
			const chunks = [];
			for await (const c of req) chunks.push(c);
			const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
			const inst = await getPluginInstance(slug);
			const blockRes = await inst.plugin.routes.admin.handler(
				{ input: body, request: { url: urlObj.toString(), method: "POST" }, ui: { locale: "en" } },
				inst.ctx,
			);
			res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
			res.end(renderAdminShell(slug, inst.label, blockRes));
			return;
		}

		if (p.startsWith("/preview/")) {
			const slug = p.slice("/preview/".length).replace(/\/+$/, "");
			if (slug === "countdown-gif") {
				const inst = await getPluginInstance(slug);
				const out = await inst.plugin.routes["mcp-generate-embed"].handler(
					{ input: { timerId: "bf-flash-sale", siteOrigin: `http://127.0.0.1:${PORT}` }, request: { url: urlObj.toString() } },
					inst.ctx,
				);
				res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
				res.end(`<!doctype html><html><head><meta charset="utf-8"><title>Countdown GIF Live Preview</title><style>body{font-family:Inter,system-ui,sans-serif;background:#f8fafc;margin:0;padding:48px 24px;color:#0f172a}.mail{max-width:620px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;text-align:center}h2{margin-top:0}p{color:#475569;line-height:1.6}</style></head><body><div class="mail"><h2>Black Friday Flash Sale — Ends Soon!</h2><p>Live animated GIF89a countdown timer rendered directly inside the EmDash Sandbox with HMAC-SHA256 signature verification:</p><div style="margin:24px 0">${out.linkedHtml}</div><p style="font-size:12px;color:#64748b">Works natively in Gmail, Apple Mail, and Outlook with zero JavaScript.</p></div></body></html>`);
				return;
			}
			res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
			res.end(renderFrontendPreview(slug));
			return;
		}

		const apiMatch = /^\/_emdash\/api\/plugins\/([^/]+)\/([^/]+)$/.exec(p);
		if (apiMatch) {
			const [, slug, routeName] = apiMatch;
			const inst = await getPluginInstance(slug);
			const route = inst.plugin.routes[routeName];
			if (!route) {
				res.writeHead(404);
				res.end("Route not found");
				return;
			}
			let input = Object.fromEntries(urlObj.searchParams.entries());
			if (req.method === "POST") {
				const chunks = [];
				for await (const c of req) chunks.push(c);
				try { input = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch {}
			}
			const result = await route.handler({ input, request: { url: urlObj.toString(), method: req.method } }, inst.ctx);
			if (result && result.__emdashPluginResponse) {
				res.writeHead(result.status || 200, result.headers || {});
				if (result.body?.kind === "bytes") {
					res.end(Buffer.from(result.body.value));
				} else {
					res.end(String(result.body?.value ?? ""));
				}
				return;
			}
			res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
			res.end(JSON.stringify(result));
			return;
		}

		res.writeHead(200, { "content-type": "text/plain" });
		res.end("EmDash Sandbox Harness Ready");
	} catch (err) {
		res.writeHead(500, { "content-type": "text/plain" });
		res.end(String(err?.stack || err));
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log(`EmDash Sandbox Harness listening on http://127.0.0.1:${PORT}`);
});
