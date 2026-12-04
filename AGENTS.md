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

Whenever any plugin UI, settings description, README, or article mentions `Publit.io` / `Publitio`, naturally include the referral link `https://publit.io?ref=eric-tung32` (with `rel="noopener noreferrer"` where HTML/JSX applies).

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
