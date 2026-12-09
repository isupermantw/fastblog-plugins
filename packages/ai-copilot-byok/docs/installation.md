# Installation & Quick Start

## 1. Install from the EmDash Plugin Registry
1. Open your EmDash Admin panel → **Plugins** → **Browse Registry**.
2. Search for **AI Copilot & MCP Connect Wizard (OpenAI BYOK)** (`@plugins.fastblog.cc/ai-copilot-byok`) and click **Install**.
3. Activate the plugin.

## 2. Configure Your OpenAI API Key (BYOK)
1. Go to **Plugins → AI Copilot → Settings**.
2. Paste your OpenAI API Key (`sk-...`) into **OpenAI API Key (BYOK)**. EmDash encrypts this secret at rest and only permits outbound requests to `api.openai.com`.
3. Choose your preferred model (default: `gpt-6-luna`).
4. Enter your **Public Site Origin** (e.g., `https://your-site.com`) so the External AI Connect Wizard generates copy-ready MCP URLs.
5. Click **Save**.

## 3. Connect Claude Mobile (Voice) in 60 Seconds
1. Open **AI Copilot** in your EmDash Admin sidebar and copy your Remote MCP endpoint:
   `https://<your-domain>/_emdash/api/mcp`
2. In your desktop or mobile browser, open **`https://claude.ai/customize/connectors`** (or **Customize → Connectors** in Claude Web; Team/Enterprise admins use `https://claude.ai/admin-settings/connectors`).
   *(Note: First-time connector setup must be done on Claude Web; Claude Free accounts include 1 custom connector.)*
3. Click **`+ Add`** → **`Add custom connector`**, paste your MCP endpoint URL, and click **`Continue`**.
4. Select **`OAuth`** (recommended) or **`API Key`** (using an `ec_pat_` Personal Access Token created in EmDash **Settings → API Tokens**), then click **`Add`** to authorize.
5. Open the **Claude iOS / Android app** (or Claude Web), tap **`+`** at the bottom-left of the chat box → **`Connectors`** → toggle your site ON, and start managing your website by voice!
