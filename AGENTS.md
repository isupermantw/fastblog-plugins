# FastBlog Open-Source EmDash Sandbox Plugins (`@plugins.fastblog.cc`)

- **Publisher Identity**: `@plugins.fastblog.cc` (`did:plc:776f7xdpfb7dj5ti2l3au3ga`)
- **Registry URL**: `https://plugins.emdashcms.com/plugins/@plugins.fastblog.cc`
- **SSH Push Command on Windows**: Always use `GIT_SSH_COMMAND='"C:/Program Files/Git/usr/bin/ssh.exe" -o BatchMode=yes' git push ssh main` (and tags).
- **Packages**: Listed in `fastblog-plugins.json` and living under `packages/<slug>/`. Every new or upgraded package must include full **8-locale UI** (`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`, `fr`, `de`), `BlockGuideKit` interactive onboarding + zero-permission `fastblog.cc/videos` video guide link, `tests/` unit checks, and pass `pnpm build && pnpm typecheck && pnpm test && pnpm validate && pnpm bundle` (<= 256 KB decompressed).

## Mandatory Dual-Track EmDash Plugin Development Covenant (Rule 56)

Every time a new EmDash plugin is developed in the future, it MUST be delivered in **two versions**:
1. **Open-Source MIT Sandbox Plugin (`@plugins.fastblog.cc/<slug>` in `E:\fastblog-plugins`)**: Simple, lightweight, minimal-permission BYOK standalone plugin with **ZERO integration or coupling to FastBlog Pro Native plugins**.
2. **FastBlog Pro Native Plugin (`E:\fastblog-workspace\template`)**: Deeply integrated with existing FastBlog Pro Native plugins (e.g., Newsletter Superman `newsletter-superman`, Commerce `fastblog-commerce`, Course LMS `fastblog-lms`, i18n `fastblog-i18n`, etc.). The exact cross-plugin integration features are decided by the user during planning (`/plan` / `/grill-me`).

## Mandatory Publit.io Affiliate Link Covenant (Rule 57)

Whenever any plugin UI, settings description, README, or article mentions `Publit.io` / `Publitio`, naturally include the referral link `https://publito.com/?ref=eric-tung32` (with `rel="noopener noreferrer"` where HTML/JSX applies).

## Mandatory Flagship Auto-Sync Covenant (`https://fastblog.cc` — Rule 55)

Every time a new open-source Sandbox plugin is created or updated in this repository, you MUST automatically sync all changes to `E:\fastblog-workspace` and `https://fastblog.cc` (`blog-official`, D1 `emdash_db_official` UUID `5570a1aa-d11d-42e8-bb71-426c85d1c320`) in the same task — never wait for the user to ask:

1. **Register in `E:\fastblog-workspace\template\src\data\showcase-catalog.ts`**:
   - Add the new plugin to `SHOWCASE_PLUGINS` with complete 6-locale metadata (`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`), permissions, routes, highlights, MCP tool names, EmDash Registry URL, GitHub URL, and `guideTranslationGroup`.
   - Dynamic counts (`SANDBOX_PLUGIN_COUNT`, `NATIVE_PLUGIN_COUNT`, `TOTAL_PLUGIN_COUNT`) automatically recalculate across homepage, `/plugins`, comparison rows, and plan cards — verify no stale hardcoded counts exist anywhere.
2. **Write & Publish a Complete 6-Locale E-E-A-T Tutorial Article on `fastblog.cc`**:
   - Publish a detailed `zh-TW` guide (`slug: guide-<slug>`, `translation_group: tg_guide_<slug>`) on `emdash_db_official` featuring:
     - Author Byline (`FastBlog 技術架構團隊` / `tg_byline_fastblog_team` in `_emdash_bylines` + `_emdash_content_bylines`),
     - Strictly **1 Category** and **1 Tag** (`taxonomies` + `content_taxonomies`),
     - SEO **Excerpt** (`excerpt`), clickable **Table of Contents (`文章目錄`)**, deep pain-point/architecture/tutorial body, and **FAQ (`常見問答`)**.
   - Translate the article (and any new taxonomies) into all 6 locales (`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`) using our native **`fastblog-i18n` (`多語系翻譯超人`)** plugin.
3. **Sync `shop_products` & Deploy**:
   - Audit and update plugin counts and descriptions in `emdash_db_official` `shop_products` (e.g., `prod_fastblog_pro_annual`, `prod_fastblog_flagship_dfy`).
   - Build/test `E:\fastblog-workspace\template`, push to GitHub, deploy `blog-official` (`fastblog.cc`), and purge affected Cloudflare CDN cache keys.

## Standardized Sandbox Plugin Development, Media/Video & Registry Release SOP (Rule 60)

Full playbook: [docs/SANDBOX_PLUGIN_RELEASE_SOP.md](./docs/SANDBOX_PLUGIN_RELEASE_SOP.md). Every new or upgraded open-source Sandbox plugin (`@plugins.fastblog.cc/<slug>`) MUST complete all 6 gates before handoff:

1. **8-Locale UI, BlockGuideKit & RFC 0001 Sandbox Compliance**:
   - Full 8-locale UI (`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`, `fr`, `de`) + `BlockGuideKit` with `videoGuideUrl: "https://fastblog.cc/videos/sandbox-<slug>"`.
   - `emdash-plugin.jsonc`: `description` `<= 140 graphemes`, `keywords` `<= 5`, `mcp.tools.<name>` uses `input:` (never `inputSchema:`).
   - Block Kit (`@emdash-cms/blocks/server`): `elements.link(label, { kind: "external", url }, { appearance: "secondary" })`, `blocks.code({ code })` (no `"html"`/`"csv"` language), `blocks.form({ submit: { label, actionId } })`, `blocks.table({ pageActionId })`.
   - Code tarball `<= 256 KB` decompressed (`<= 128 KB`/file, `<= 20` files, zero Node built-ins); must pass `pnpm build; pnpm typecheck; pnpm test; pnpm validate; pnpm bundle`.
2. **Registry Visual Assets (`./images/` + `release.artifacts`)**:
   - Store visual assets outside the code bundle in `packages/<slug>/images/` so they upload as separate PDS blobs (`cdn.em-da.sh`) without consuming the `256 KB` code cap.
   - Generate Brand Icon (`256x256` PNG) & Banner (`1280x720` PNG) via `node scripts/generate-registry-media.mjs --only=<slug>`.
   - Capture 4 UI screenshots (`1280x800` PNG, `<= 1 MiB` each: `01-overview.png`, `02-workspace.png`, `03-guide.png`, `04-preview.png`) against local Sandbox Harness (`scripts/sandbox-harness/render-studio.mjs`, port `4399`) via `node E:\fastblog-workspace\scripts\video-studio\run-sandbox-suite.mjs --only=<slug> --screenshots-only`.
   - Wire `icon`, `banner`, and `screenshots` in `emdash-plugin.jsonc` -> `release.artifacts`.
3. **5 CommonMark Registry Sections (`./docs/*.md`)**:
   - `plugins.emdashcms.com` does **NOT** render `README.md`; populate all 5 `sections` (`description`, `installation`, `faq`, `security`, `changelog`) via `{ "file": "./docs/<section>.md" }`, each strictly `<= 2,000 graphemes` / `20,000 bytes`.
   - Place `🎬 **Watch the 8-Locale Video Tutorial:** [https://fastblog.cc/videos/sandbox-<slug>](https://fastblog.cc/videos/sandbox-<slug>)` at the top of `docs/description.md` and `docs/installation.md` (registry prose cannot embed `<video>`/`<iframe>`).
4. **16:9 English-Voiced + 8-Locale CC Video Tutorial (`fastblog.cc/videos/sandbox-<slug>`)**:
   - Record & publish via `$env:NODE_OPTIONS='--use-system-ca'; $env:TTS_PROVIDER='openai'; node E:\fastblog-workspace\scripts\video-studio\run-sandbox-suite.mjs --only=<slug> --publish` (auto-`chdir` to `E:\fastblog-workspace`, strips hyphens for Publit.io `public_id`, generates 8-locale WebVTT CC from `sourceLocale: "en"`, syncs D1 `emdash_db_official`).
5. **Two-Track EmDash Registry Release & Moderation Tracking**:
   - **Direct Publish (first release / non-delegated)**: `emdash-plugin publish` then `emdash-plugin update-package --yes`.
   - **Provenance OIDC Delegated**: verify `isupermantw/fastblog-plugins` is **Public** on GitHub (EmDash provenance attestations fail on private/internal repos) and secret-free, then bump version, commit, tag `<slug>@<version>`, push `main` + tag via SSH (`emdash-release.yml` publishes tarball + `release.artifacts`), and run `emdash-plugin update-package --yes` for `sections`.
   - Track release approval (`waiting for checks` -> `listing-passed`, required before `icon`/`banner`/`screenshots` appear publicly) with `emdash-plugin info plugins.fastblog.cc <slug> --version <ver> --watch`.
6. **Flagship `fastblog.cc` Auto-Sync**: Complete Rule 55 (catalog, 8-locale E-E-A-T guide, `shop_products`, deploy & CF cache purge) in the same delivery.
