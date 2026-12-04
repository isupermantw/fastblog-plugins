### Does Ad Inserter Lite slow down my Core Web Vitals?
No. The embed script loads asynchronously with `defer`, and the `public-slots` endpoint is edge-cacheable (`max-age=60`).

### Can I target desktop and mobile visitors separately?
Yes! Each ad slot can be set to `All Devices`, `Desktop Only (>= 768px)`, or `Mobile Only (< 768px)`.

### Can AI assistants manage my ad slots?
Yes! 4 native EmDash MCP tools (`list_slots`, `upsert_slot`, `delete_slot`, `get_embed_code`) are built in.

### Does this plugin require FastBlog Pro?
No. It is 100% standalone MIT open-source software for any EmDash v1.5+ site.
