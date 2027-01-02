# Frequently Asked Questions

**Does this plugin send data to external servers?**
No. `nav-lite` declares zero `network:request` capabilities and stores all menu configuration locally in EmDash sandbox KV.

**Can AI assistants design my menu automatically?**
Yes! All 5 native MCP tools (`list_menu_items`, `replace_menu_tree`, `upsert_menu_item`, `delete_menu_item`, `update_nav_style`) work out of the box with Claude, ChatGPT, and Codex.

**Does it work on mobile devices?**
Yes. Below 900px width, desktop links automatically collapse into an accessible `☰` slide-out drawer with zero horizontal overflow.
