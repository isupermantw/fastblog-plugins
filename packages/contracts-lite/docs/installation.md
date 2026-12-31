🎬 **Watch the 8-Locale Video Tutorial:** [https://fastblog.cc/videos/sandbox-contracts-lite](https://fastblog.cc/videos/sandbox-contracts-lite)

### 1. Install in EmDash

Install `@plugins.fastblog.cc/contracts-lite` from the EmDash Plugin Registry or run `emdash-plugin install @plugins.fastblog.cc/contracts-lite`.

### 2. Configure Party A & Optional Emailit Settings

1. Open **Plugins -> Contract E-Sign & Proposals Lite -> Settings**.
2. Enter your **Default Party A Company** (`{{party_a_company}}`) and **Default Party A Signer** (`{{party_a_signer}}`).
3. Set **Public Site Origin** (e.g., `https://yourdomain.com`).
4. *(Optional for live email delivery)* Add your **Emailit API Key** (`api.emailit.com`) and **Verified Sender Email**.

### 3. Create & Send Contracts or Embed Summary Cards

Open **Contracts Lite** in EmDash Admin, click a demo preset or fill out the form to issue an HMAC signing URL, or embed `<div data-emdash-contract="default"></div>` + `<script defer src="..."></script>` on any page.