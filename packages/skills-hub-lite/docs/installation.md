🎬 **Watch the 8-Locale Video Tutorial:** [https://fastblog.cc/videos/sandbox-skills-hub-lite](https://fastblog.cc/videos/sandbox-skills-hub-lite)

### 1. Install in EmDash

Install `@plugins.fastblog.cc/skills-hub-lite` from the EmDash Plugin Registry or run `emdash-plugin install @plugins.fastblog.cc/skills-hub-lite`.

### 2. Configure Settings (BYOK)

1. Open **Plugins -> Skills Hub & Emailit Gate Lite -> Settings**.
2. Set **Public Site Origin** (e.g., `https://yourdomain.com`).
3. *(Optional for live email delivery)* Add your **Emailit API Key** (`api.emailit.com`) and **Verified Sender Email**.
4. *(Optional)* Set **Post-Copy Offer URL** and **Post-Copy Offer CTA Label** to display a recommended offer after users copy the unlocked skill.
5. *(Optional)* Host demo clips on Cloudflare R2 or [Publit.io](https://publito.com/?ref=eric-tung32) and paste the video URL per skill.

### 3. Add a Skill & Embed on Any Page

Open the **Skills Hub Lite** admin page, click a preset button or paste your `SKILL.md`, and copy the 1-line `<script defer src="..."></script>` snippet onto any page containing `<div data-emdash-skills="all"></div>`.
