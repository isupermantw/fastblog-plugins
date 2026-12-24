import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGES_DIR = path.resolve(__dirname, "..", "packages");

const PHASE2_SPECS = [
	{
		slug: "fastblog-i18n-byok",
		nextVersion: "0.2.1",
		prevVersion: "0.2.0",
		name: "AI Multilingual Translator (OpenAI BYOK)",
		noFrontend: true,
		guideSlug: "guide-fastblog-i18n-byok",
		caps: "content:read, content:write, content:publish, schema:read, taxonomies:read, taxonomies:write, network:request",
		hosts: "api.openai.com",
		features: [
			"**Lossless PortableText AST Preservation**: Protects inline marks, links, code spans, and tables with 1-to-1 placeholder verification.",
			"**0-LLM Cost Estimator**: Preview exact segment and token counts before making a single OpenAI API call.",
			"**4-Tab Workbench + Editor Sidebar Panel**: Translate single entries, batch queues (up to 5/click), brand Glossary locks, and Categories/Tags with `translationOf` linking.",
			"**8-Locale UI & 6 Native MCP Tools**: `list_locales`, `get_translation_status`, `list_untranslated`, `translate_entry`, `translate_taxonomies`, `upsert_glossary`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/fastblog-i18n-byok` from the EmDash Plugin Directory.",
			"Enter your **OpenAI API Key (BYOK)** and comma-separated `targetLocales` (e.g. `zh-TW,ja,ko,es,fr,de`) in Plugin Settings.",
			"Open **Admin → AI Translator** or any Post Editor Sidebar to estimate tokens and generate linked translations.",
		],
		faq: [
			["Is my OpenAI API Key ever sent to FastBlog or third parties?", "Never. `allowedHosts` is strictly locked to `api.openai.com` and enforced by the EmDash Worker sandbox."],
			["Will PortableText bold text, links, or tables break?", "No. Inline marks and URLs are masked with verified placeholders before translation and restored cleanly."],
			["Are translated posts linked for SEO hreflang?", "Yes! Every created translation joins the source entry's `translationGroup` via EmDash's native `translationOf` option."],
		],
		proNote: "Need automated sitewide translation queues, custom domain routing, and managed multi-site hosting? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "video-gallery-publitio",
		nextVersion: "0.2.1",
		prevVersion: "0.2.0",
		name: "Video Gallery (Publit.io BYOK)",
		noFrontend: false,
		guideSlug: "guide-video-gallery-publitio-en",
		caps: "network:request",
		hosts: "api.publit.io",
		features: [
			"**1-Click Publit.io Folder Sync**: Sync videos and subfolders from your [Publit.io account](https://publito.com/?ref=eric-tung32) into isolated plugin KV.",
			"**Server-Side Single-Use Signed Uploads**: Generate 1-hour SHA-1 pre-signed upload URLs without ever exposing `apiSecret` to browsers.",
			"**1-Line Responsive Gallery Embed**: Drop `<div data-emdash-video-gallery>` + `<script defer>` into any page or post.",
			"**8-Locale Studio & 4 Native MCP Tools**: `list_videos`, `get_video`, `sync_folder`, `get_gallery_stats`.",
		],
		setup: [
			"Sign up or log in to [Publit.io](https://publito.com/?ref=eric-tung32) and copy your API Key & API Secret.",
			"Install `@plugins.fastblog.cc/video-gallery-publitio`, paste your keys and `siteOrigin` in Plugin Settings.",
			"Click **Sync Publit.io Folder** in **Admin → Video Gallery** and paste the 1-line embed code onto any page.",
		],
		faq: [
			["Does this expose my Publit.io API Secret to browsers?", "No. All SHA-1 signatures are computed server-side inside the EmDash Sandbox."],
			["Do I need a paid video hosting plan?", "No—[Publit.io](https://publito.com/?ref=eric-tung32) offers a generous free tier and BYOK pricing with zero FastBlog markup."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need 8-locale WebVTT subtitle management, chapter markers, VideoObject SEO schema, and native R2 uploads? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "contact-form-byok",
		nextVersion: "0.2.1",
		prevVersion: "0.2.0",
		name: "Contact Form & Inbox (Emailit BYOK)",
		noFrontend: false,
		guideSlug: "guide-contact-form-byok-en",
		caps: "network:request",
		hosts: "api.emailit.com, challenges.cloudflare.com",
		features: [
			"**Auto 8-Locale Contact Form**: Single `<script defer>` snippet automatically localizes labels and validation in `en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `fr`, `de`.",
			"**Multi-Layer Anti-Spam**: Combines honeypot trap, stateless HMAC load tokens, blocked spam keywords, and optional Cloudflare Turnstile verification.",
			"**Emailit BYOK + Formula-Safe CSV**: Sends admin notifications and visitor autoresponders via `api.emailit.com` and exports spreadsheet-safe CSVs.",
			"**8-Locale Inbox & 5 Native MCP Tools**: `list_submissions`, `get_submission`, `update_submission_status`, `delete_submission`, `get_stats`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/contact-form-byok` from the EmDash Plugin Directory.",
			"Configure your **Emailit API Key**, verified sender, notification email, `siteOrigin`, and optional Turnstile keys in Plugin Settings.",
			"Paste the 1-line embed snippet from **Admin → Contact Inbox** onto your Contact page.",
		],
		faq: [
			["Do blocked spam submissions consume Emailit credits?", "No. Honeypot, keyword, and Turnstile blocks are silently quarantined without calling `api.emailit.com`."],
			["Is the CSV export safe for Excel and Google Sheets?", "Yes! Leading `=`, `+`, `-`, `@` characters are neutralized against spreadsheet formula injection."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need multi-form builders, localized per-form autoresponders, and managed email relays? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "newsletter-emailit-byok",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "Newsletter & Broadcasts (Emailit BYOK)",
		noFrontend: false,
		guideSlug: "guide-newsletter-emailit-byok-en",
		caps: "network:request",
		hosts: "api.emailit.com",
		features: [
			"**Own Your Audience in Private KV**: Subscribers stay 100% inside your EmDash plugin KV with outbound access restricted strictly to `api.emailit.com`.",
			"**HMAC Double Opt-In & RFC 8058 Unsubscribe**: Signed confirmation emails plus automatic `List-Unsubscribe: One-Click` headers on every broadcast.",
			"**1-Line Signup Form & Broadcast Sender**: Embed a responsive signup form anywhere and send HTML broadcasts (up to 50 active subscribers per batch).",
			"**8-Locale Studio & 5 Native MCP Tools**: `list_subscribers`, `add_subscriber`, `unsubscribe`, `send_broadcast`, `get_stats`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/newsletter-emailit-byok` from the EmDash Plugin Directory.",
			"Enter your **Emailit API Key**, verified sender email, and `siteOrigin` in Plugin Settings.",
			"Embed the 1-line signup form from **Admin → Newsletter** and start sending broadcasts.",
		],
		faq: [
			["Where are subscriber emails stored?", "Privately inside your EmDash site's isolated plugin KV—never shared with third parties."],
			["Is one-click unsubscribe supported?", "Yes! Every broadcast includes an HMAC-signed unsubscribe link and RFC 8058 headers."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need segmented lists, automated follow-up drip sequences, Emailit Verify hygiene, and revenue attribution? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "wp-migrator-lite",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "WP Migrator Lite (WXR to EmDash)",
		noFrontend: true,
		guideSlug: "guide-wp-migrator-lite-en",
		caps: "content:read, content:write",
		hosts: "[] (Zero outbound network)",
		features: [
			"**100% Local Zero-Network Parsing**: Pure TypeScript WXR XML parser runs strictly inside the EmDash Sandbox—your XML never leaves your site.",
			"**Dry-Run Preview + 20-Post Batches**: Preview detected posts with zero writes, then import up to 20 posts per run with automatic slug deduplication.",
			"**HTML-to-PortableText + 301 Redirect CSV**: Converts headings, paragraphs, lists, and blockquotes into clean EmDash PortableText and generates an `old_path,new_path` 301 CSV.",
			"**8-Locale Studio & 3 Native MCP Tools**: `preview_wxr`, `import_wxr_batch`, `get_import_history`.",
		],
		setup: [
			"In WordPress Admin, export your posts via **Tools → Export → Posts** (`.xml`).",
			"Install `@plugins.fastblog.cc/wp-migrator-lite` and open **Admin → WP Migrator**.",
			"Paste your WXR XML, run **Dry-Run Preview**, then switch to **Import Batch** and copy the generated 301 redirect CSV.",
		],
		faq: [
			["Does WP Migrator Lite upload my XML externally?", "Never! `allowedHosts` is empty (`[]`)—everything runs locally inside the sandbox."],
			["Will re-running an import create duplicate posts?", "No. Existing slugs in the target collection are automatically skipped."],
			["How do I migrate 1,000+ posts with media and WooCommerce?", "Explore [FastBlog Pro](https://fastblog.cc/plugins) for live WordPress Bridge sync, R2 media migration, and WooCommerce/MailPoet/LMS migration."],
		],
		proNote: "Need 1,000+ post resumable Bridge sync, R2 media re-hosting, and WooCommerce/MailPoet/LMS migration? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "evergreen-webinar-lite",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "Evergreen Webinar Lite",
		noFrontend: false,
		guideSlug: "guide-evergreen-webinar-lite-en",
		caps: "[] (Zero special capabilities)",
		hosts: "[] (Zero outbound network)",
		features: [
			"**Registration Gate → Automated Watch Room**: Visitors register with name and email to unlock your pre-recorded presentation immediately.",
			"**Publit.io, YouTube & MP4 Support**: Host videos on [Publit.io](https://publito.com/?ref=eric-tung32), YouTube, or direct MP4 URLs.",
			"**Timed CTA Offer Reveal**: Configure the exact minute when your special offer CTA button appears below the player.",
			"**8-Locale Studio & 4 Native MCP Tools**: `list_webinars`, `upsert_webinar`, `list_registrants`, `get_embed_code`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/evergreen-webinar-lite` and set your `siteOrigin` in Plugin Settings.",
			"Create a webinar in **Admin → Evergreen Webinars** with your [Publit.io](https://publito.com/?ref=eric-tung32)/YouTube/MP4 URL and timed CTA settings.",
			"Paste the 1-line embed snippet onto any landing page.",
		],
		faq: [
			["Does this plugin require external network permissions?", "No! Zero capabilities and zero allowed hosts—webinars and registrants stay privately in plugin KV."],
			["Which video hosts are supported?", "Direct MP4 files, [Publit.io](https://publito.com/?ref=eric-tung32) embeds/MP4s, and YouTube embed URLs."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need rolling session schedules, simulated live chat, reminder emails, and drop-off analytics? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "digital-store-lite",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "Digital Store Lite",
		noFrontend: false,
		guideSlug: "guide-digital-store-lite-en",
		caps: "[] (Zero special capabilities)",
		hosts: "[] (Zero outbound network)",
		features: [
			"**Zero-Fee External Checkout Catalog**: Link products directly to Stripe Payment Links, Gumroad, LemonSqueezy, or any checkout URL.",
			"**1-Line Responsive Storefront Grid**: Render a clean multi-column product grid with cover images, currency badges (`USD / TWD / EUR / JPY`), and buy buttons.",
			"**Zero Permissions & Edge-Cached**: Products live in private plugin KV; public catalog JSON caches for 60s at the edge.",
			"**8-Locale Studio & 4 Native MCP Tools**: `list_products`, `upsert_product`, `delete_product`, `get_embed_code`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/digital-store-lite` and configure `defaultCurrency` and `siteOrigin` in Plugin Settings.",
			"Add your digital products and external payment links in **Admin → Digital Store**.",
			"Paste the 1-line storefront embed code into any EmDash page.",
		],
		faq: [
			["Does Digital Store Lite charge transaction fees?", "Zero fees! Buyers go directly to your own Stripe, Gumroad, or payment link."],
			["Do I need to store payment API keys in EmDash?", "No—because it uses external payment links, zero payment secrets are required."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need native NewebPay/LINE Pay/PayPal checkout, e-invoices, signed R2 downloads, and LMS auto-enrollment? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "course-lms-lite",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "Course LMS Lite",
		noFrontend: false,
		guideSlug: "guide-course-lms-lite-en",
		caps: "[] (Zero special capabilities)",
		hosts: "[] (Zero outbound network)",
		features: [
			"**Fast Mini-Course Curriculum Builder**: Define lessons in seconds with `Lesson Title | Video URL` lines ([Publit.io](https://publito.com/?ref=eric-tung32), YouTube, or MP4).",
			"**1-Line Interactive Course Player**: Learners get a responsive video player, lesson switcher sidebar, and automatic browser-local completion progress bar.",
			"**Zero Permissions**: All curricula stay privately inside plugin KV with zero external network calls.",
			"**8-Locale Studio & 4 Native MCP Tools**: `list_courses`, `upsert_course`, `delete_course`, `get_embed_code`.",
		],
		setup: [
			"Upload your lesson videos to [Publit.io](https://publito.com/?ref=eric-tung32), YouTube, or any MP4 host.",
			"Install `@plugins.fastblog.cc/course-lms-lite`, set `siteOrigin`, and create your course in **Admin → Course LMS**.",
			"Paste the 1-line course player embed into any EmDash page.",
		],
		faq: [
			["Does Course LMS Lite require student accounts?", "No—it is designed for open lead-magnet mini-courses and product academies with local progress tracking."],
			["Can I embed multiple different courses on different pages?", "Yes! Each course has its own slug (`data-emdash-course=\"<slug>\"`)."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need private student login, R2 private streaming with watermarks, quizzes, certificates, and checkout auto-enrollment? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
	{
		slug: "customer-tier-lite",
		nextVersion: "0.1.1",
		prevVersion: "0.1.0",
		name: "Customer Tier & VIP Ledger Lite",
		noFrontend: true,
		guideSlug: "guide-customer-tier-lite-en",
		caps: "[] (Zero special capabilities)",
		hosts: "[] (Zero outbound network)",
		features: [
			"**Automatic VIP / Gold / Silver / Bronze Tiers**: Customize spend thresholds in Plugin Settings and recompute customer tiers automatically on every recorded purchase.",
			"**Private KV Leaderboard**: Track cumulative spend, order frequency, and notes with zero external permissions.",
			"**Formula-Safe CSV Export**: One-click CSV export neutralizing leading `=`, `+`, `-`, `@` characters against spreadsheet injection.",
			"**8-Locale Studio & 4 Native MCP Tools**: `list_customers`, `record_purchase`, `get_tier_summary`, `export_csv`.",
		],
		setup: [
			"Install `@plugins.fastblog.cc/customer-tier-lite` from the EmDash Plugin Directory.",
			"Adjust `vipThreshold`, `goldThreshold`, and `silverThreshold` in Plugin Settings to match your pricing.",
			"Log purchases in **Admin → Customer Tiers** or automate recording via the `record_purchase` MCP tool.",
		],
		faq: [
			["Does Customer Tier Lite share customer data externally?", "Never! Zero capabilities and zero allowed hosts—everything stays strictly inside plugin KV."],
			["Can AI agents or external automations log purchases?", "Yes! Call the built-in `record_purchase` MCP tool to append spend and recompute tiers automatically."],
			["Does it require FastBlog Pro?", "No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site."],
		],
		proNote: "Need automated 4-pillar RFM funnels unifying Commerce orders, LMS enrollments, Webinar attendance, and Newsletter engagement? Explore [FastBlog Pro](https://fastblog.cc/plugins).",
	},
];

for (const s of PHASE2_SPECS) {
	const pkgDir = path.join(PACKAGES_DIR, s.slug);
	const docsDir = path.join(pkgDir, "docs");
	fs.mkdirSync(docsDir, { recursive: true });
	const videoUrl = `https://fastblog.cc/videos/sandbox-${s.slug}`;

	// 1. Write 5 CommonMark docs/*.md files
	fs.writeFileSync(
		path.join(docsDir, "description.md"),
		`🎬 **Watch the 8-Locale Video Tutorial:** [${videoUrl}](${videoUrl}) *(English narration + 8-language CC subtitles: EN, zh-TW, zh-CN, JA, KO, ES, FR, DE)*\n\n**${s.name}** is a lightweight, open-source MIT EmDash Sandbox plugin built with strict least-privilege isolation.\n\n### Key Features\n${s.features.map((f) => `- ${f}`).join("\n")}\n\n> Open-source MIT standalone plugin—zero dependency on FastBlog Pro. ${s.proNote}\n`,
		"utf8",
	);

	fs.writeFileSync(
		path.join(docsDir, "installation.md"),
		`🎬 **Video Walkthrough (8-Locale CC):** [${videoUrl}](${videoUrl})\n\n### 3-Step Quick Start\n${s.setup.map((step, i) => `${i + 1}. ${step}`).join("\n")}\n\n### Written Guide (8 Locales)\nRead the full step-by-step guide at [https://fastblog.cc/posts/${s.guideSlug}](https://fastblog.cc/posts/${s.guideSlug}).\n`,
		"utf8",
	);

	fs.writeFileSync(
		path.join(docsDir, "faq.md"),
		s.faq.map(([q, a]) => `### ${q}\n${a}`).join("\n\n") + "\n",
		"utf8",
	);

	fs.writeFileSync(
		path.join(docsDir, "security.md"),
		`### Trust Contract\n- **Capabilities:** \`${s.caps}\`\n- **Allowed Hosts:** \`${s.hosts}\`\n- **Storage:** Plugin-private KV namespace only\n\nAll sensitive credentials remain encrypted by the EmDash host and never leave the sandbox. Report security issues to \`security@fastblog.cc\`.\n`,
		"utf8",
	);

	fs.writeFileSync(
		path.join(docsDir, "changelog.md"),
		`### ${s.nextVersion}\n- Added full Registry \`sections\` documentation (Overview, Installation, FAQ, Security, Changelog).\n- Added custom icon, banner, and 4 UI screenshots via \`release.artifacts\`.\n- Deep-linked the studio Video Guide button directly to the 8-locale captioned tutorial video.\n\n### ${s.prevVersion}\n- Added 8-locale Block Kit UI switching, interactive BlockGuideKit onboarding, and native MCP tools.\n`,
		"utf8",
	);

	// 2. Bump package.json version
	const pkgJsonPath = path.join(pkgDir, "package.json");
	const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
	pkgJson.version = s.nextVersion;
	fs.writeFileSync(pkgJsonPath, JSON.stringify(pkgJson, null, 2) + "\n", "utf8");

	// 3. Wire sections + release.artifacts in emdash-plugin.jsonc
	const manifestPath = path.join(pkgDir, "emdash-plugin.jsonc");
	const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
	manifest.sections = {
		description: { file: "./docs/description.md" },
		installation: { file: "./docs/installation.md" },
		faq: { file: "./docs/faq.md" },
		security: { file: "./docs/security.md" },
		changelog: { file: "./docs/changelog.md" },
	};
	const screen4 = s.noFrontend ? "./images/screen-4-details.png" : "./images/screen-4-frontend.png";
	manifest.release = {
		artifacts: {
			icon: { file: "./images/icon.png" },
			banner: { file: "./images/banner.png" },
			screenshots: [
				{ file: "./images/screen-1-overview.png", lang: "en" },
				{ file: "./images/screen-2-workspace.png", lang: "en" },
				{ file: "./images/screen-3-guided-tour.png", lang: "en" },
				{ file: screen4, lang: "en" },
			],
		},
	};
	fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, "\t") + "\n", "utf8");

	// 4. Deep-link videoGuideUrl in src/plugin.ts
	const pluginTsPath = path.join(pkgDir, "src", "plugin.ts");
	let pluginTs = fs.readFileSync(pluginTsPath, "utf8");
	if (!pluginTs.includes("videoGuideUrl:")) {
		pluginTs = pluginTs.replace(
			/(checklistCollapsed:\s*guideState\.checklistCollapsed,\s*\r?\n\s*locale(?::\s*[a-zA-Z0-9_]+)?,)/,
			`$1\n\t\tvideoGuideUrl: "${videoUrl}",`,
		);
		fs.writeFileSync(pluginTsPath, pluginTs, "utf8");
	}

	console.log(`✔ Wired docs, artifacts, v${s.nextVersion} & videoGuideUrl for ${s.slug}`);
}
