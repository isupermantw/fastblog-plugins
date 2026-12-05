### Frequently Asked Questions

**Q: Does Page Builder Lite work on mobile devices without horizontal scrolling?**
Yes. The embed widget uses `box-sizing: border-box`, `overflow-x: hidden`, `clamp()` fluid typography, and `repeat(auto-fit, minmax(min(220px, 100%), 1fr))` so it renders cleanly at 375px and above.

**Q: Can I customize the color theme?**
Yes. Enter `ocean`, `emerald`, `obsidian`, or `ivory` in the theme field when creating or updating a page (or pass `theme` via the `upsert_page` MCP tool).

**Q: Is this safe from XSS when rendering user text?**
Yes. The frontend embed script builds all DOM nodes using `document.createElement` and `.textContent`, and validates CTA links to allow only `http://` or `https://` URLs.

**Q: What is the difference between Page Builder Lite and FastBlog Pro Page Builder?**
Page Builder Lite is a 100% free, zero-permission sandbox landing page composer. FastBlog Pro includes a full 12-block visual drag-and-drop studio, AI Page Architect (OpenAI BYOK), AI image generation, visual color/gradient/shadow pickers, and 8-locale automatic page translation.
