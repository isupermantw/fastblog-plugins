# Frequently Asked Questions

### Does Claude's Free plan support Remote MCP Custom Connectors?
Yes! According to Anthropic's official documentation, **Claude Free** supports Remote MCP Custom Connectors (limit: **1 custom connector** per free account), along with Pro, Max, Team, and Enterprise plans. Once added on Claude Web (`https://claude.ai/customize/connectors`), it automatically syncs to Claude Desktop and the iOS/Android mobile apps.

### Why can't I find the "Add custom connector" button in the Claude mobile app?
Anthropic currently places connector creation strictly on **Claude Web** at `https://claude.ai/customize/connectors` (**Customize → Connectors**). Add your EmDash MCP URL once in a web browser, and it will automatically appear in your Claude mobile app under the chat box's **`+` → Connectors** menu.

### Is my OpenAI API Key sent to FastBlog servers?
**Never.** This plugin runs inside EmDash's isolated Worker sandbox with `allowedHosts: ["api.openai.com"]`. Your key is encrypted by your EmDash host and sent exclusively to `https://api.openai.com/v1/chat/completions`.

### Does this plugin slow down my public blog pages?
**Zero impact.** It registers only admin UI routes and MCP endpoints — zero frontend scripts, zero public CSS, and zero extra D1 reads for public visitors.

### What is the difference between this MIT Sandbox plugin and FastBlog Native AI Copilot Pro?
This MIT plugin (`@plugins.fastblog.cc/ai-copilot-byok`) is a lightweight, standalone BYOK copilot + MCP connect wizard for any EmDash site. **FastBlog Native AI Copilot Pro (`fastblog-ai-agent`)** adds 2-Meta-Tool Progressive Discovery across 160+ commercial plugin MCP tools (Commerce, LMS, Newsletter, Webinar, Booking, i18n), HMAC-signed resumable HITL approval cards, and a `<1.5KB` floating drawer across every admin page.
