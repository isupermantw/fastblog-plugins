# FastBlog EmDash Sandboxed Plugins

Public monorepo of lightweight, capability-scoped [EmDash CMS](https://emdashcms.com/) MIT sandboxed plugins built and maintained by [@plugins.fastblog.cc](https://fastblog.cc).

Every plugin features:
- **8-Locale Block Kit UI** (`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`, `fr`, `de`) with instant language switcher.
- **Interactive Onboarding (`BlockGuideKit`)**: live setup checklist, step-by-step guided tour, FAQ accordion, and direct link to [FastBlog Video Academy](https://fastblog.cc/videos).
- **Minimal-Privilege BYOK Sandbox**: strict `allowedHosts`, zero Node built-ins, `<= 256 KB` bundle footprint, and standalone MIT operation (zero dependency on FastBlog Pro).

> Need multi-site SaaS hosting, managed email relays, D1 SQL analytics, R2 private video streaming, or cross-plugin automation? Explore [FastBlog Pro](https://fastblog.cc).

## Packages

### Wave 1 (Published / Ready for Registry)
- [`packages/countdown-gif`](./packages/countdown-gif) (`v0.4.0`): **Countdown GIF & Evergreen Timer (`countdown-gif`)** — Zero-permission (`capabilities: []`) animated GIF89a countdown timers for emails, Evergreen deadline 302 redirects, 8-locale Block Kit studio + Guided Onboarding, and 4 built-in MCP tools.
- [`packages/fastblog-i18n-byok`](./packages/fastblog-i18n-byok) (`v0.2.0`): **AI Multilingual Translator — OpenAI BYOK (`fastblog-i18n-byok`)** — Minimal-permission (`allowedHosts: ["api.openai.com"]`) AI translator using OpenAI (`gpt-6-luna` / `gpt-4o-mini`) with PortableText AST preservation, `/translate` 4-tab Workbench, Editor Sidebar Panel, Glossary, Taxonomy translation, 8-locale UI, and 6 native MCP tools.
- [`packages/video-gallery-publitio`](./packages/video-gallery-publitio) (`v0.2.0`): **Video Gallery — Publit.io BYOK (`video-gallery-publitio`)** — Minimal-permission (`allowedHosts: ["api.publit.io"]`) responsive video gallery with 1-click Publit.io folder sync ([sign up at Publit.io](https://publito.com/?ref=eric-tung32)), single-use signed upload URLs, 1-line embed snippet, 8-locale UI, and 4 MCP tools.
- [`packages/contact-form-byok`](./packages/contact-form-byok) (`v0.2.0`): **Contact Form & Inbox — Emailit BYOK (`contact-form-byok`)** — Minimal-permission (`api.emailit.com`, `challenges.cloudflare.com`) 8-locale auto-localized contact form, Cloudflare Turnstile & honeypot anti-spam, Block Kit inbox, formula-safe CSV export, and 5 MCP tools.

### Wave 2 (New MIT Sandbox Plugins)
- [`packages/ad-inserter-lite`](./packages/ad-inserter-lite) (`v0.1.0`): **Ad Inserter Lite (`ad-inserter-lite`)** — Zero-permission (`capabilities: []`) ad slot manager (top / after-paragraph / bottom), device targeting (`all`/`desktop`/`mobile`), 1-line embed script, 8-locale UI, and 4 MCP tools.
- [`packages/newsletter-emailit-byok`](./packages/newsletter-emailit-byok) (`v0.1.0`): **Newsletter & Broadcasts — Emailit BYOK (`newsletter-emailit-byok`)** — Minimal-permission (`allowedHosts: ["api.emailit.com"]`) standalone newsletter with double opt-in, 1-line signup embed, KV subscriber manager, broadcast sender with RFC 8058 unsubscribe, 8-locale UI, and 5 MCP tools.
- [`packages/wp-migrator-lite`](./packages/wp-migrator-lite) (`v0.1.0`): **WP Migrator Lite (`wp-migrator-lite`)** — Zero-network (`allowedHosts: []`) WordPress WXR XML importer converting HTML to PortableText AST, up to 20 posts/batch with slug deduplication, 301 redirect CSV generator, 8-locale UI, and 3 MCP tools.
- [`packages/evergreen-webinar-lite`](./packages/evergreen-webinar-lite) (`v0.1.0`): **Evergreen Webinar Lite (`evergreen-webinar-lite`)** — Zero-permission (`capabilities: []`) evergreen webinar funnel with registration gate, Publit.io ([sign up](https://publito.com/?ref=eric-tung32)) / YouTube / MP4 watch room, timed CTA reveal, KV registrants, 8-locale UI, and 4 MCP tools.

### Wave 3 (Monetization, LMS & CRM)
- [`packages/digital-store-lite`](./packages/digital-store-lite) (`v0.1.0`): **Digital Store Lite (`digital-store-lite`)** — Zero-permission (`capabilities: []`) digital product catalog with Stripe / Gumroad / Payment Link checkout buttons, 1-line responsive storefront grid embed, 8-locale UI, and 4 MCP tools.
- [`packages/course-lms-lite`](./packages/course-lms-lite) (`v0.1.0`): **Course LMS Lite (`course-lms-lite`)** — Zero-permission (`capabilities: []`) mini-course builder & interactive player with Publit.io ([sign up](https://publito.com/?ref=eric-tung32)) / YouTube / MP4 lessons, browser-local progress checklist, 1-line embed, 8-locale UI, and 4 MCP tools.
- [`packages/customer-tier-lite`](./packages/customer-tier-lite) (`v0.1.0`): **Customer Tier & VIP Ledger Lite (`customer-tier-lite`)** — Zero-permission (`capabilities: []`) customer spend & RFM ledger auto-classifying VIP / Gold / Silver / Bronze tiers, formula-safe CSV export, 8-locale UI, and 4 MCP tools.

### Wave 4 (Landing Page, Visual Hub & Affiliate — 14 / 14 Plugins)
- [`packages/page-builder-lite`](./packages/page-builder-lite) (`v0.1.0`): **Page Builder Lite (`page-builder-lite`)** — Zero-permission (`capabilities: []`) high-conversion landing page composer with 1-click sales & lead presets, 4 curated gradient themes (`ocean`/`emerald`/`obsidian`/`ivory`), 375px mobile-safe 1-line responsive embeds, 8-locale UI, and 4 MCP tools.
- [`packages/visual-hub-lite`](./packages/visual-hub-lite) (`v0.1.0`): **Visual Hub Lite (`visual-hub-lite`)** — Zero-permission (`capabilities: []`) interactive showcase for Google NotebookLM infographics (HD lightbox), knowledge comics (strip/paged reader), and 16:9 slide decks (carousel) with 1-line XSS-safe embeds, 8-locale UI, and 4 MCP tools.
- [`packages/affiliate-lite`](./packages/affiliate-lite) (`v0.1.0`): **Affiliate & Referral Tracker Lite (`affiliate-lite`)** — Zero-permission (`capabilities: []`) first-party `?ref=` referral click tracker, partner link generator, 1-line affiliate invite banner embed, Taiwan 9A / 2.11% NHI / B2B 3-part invoice / non-resident payout tax calculator, 8-locale UI, and 4 MCP tools.

## Publisher Identity & Domain Handle

- **Permanent Publisher DID**: `did:plc:776f7xdpfb7dj5ti2l3au3ga`
- **Custom Domain Handle**: `@plugins.fastblog.cc` (`_atproto.plugins.fastblog.cc` TXT record)
- **Registry Profile**: https://plugins.emdashcms.com/plugins/@plugins.fastblog.cc

## Development & Publishing

1. Install workspace dependencies:
   ```bash
   pnpm install
   ```
2. Build, typecheck, test, validate, and bundle all plugins:
   ```bash
   pnpm run build && pnpm run typecheck && pnpm run test && pnpm run validate && pnpm run bundle
   ```
3. Publish from a package directory (versions are immutable in EmDash Registry):
   ```bash
   cd packages/<slug>
   emdash-plugin publish
   emdash-plugin update-package --yes   # when updating package description/keywords
   ```
