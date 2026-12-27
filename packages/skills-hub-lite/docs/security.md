### Sandboxed Capability & Network Scope

- **Requested Capabilities**: `["network:request"]` ONLY, strictly scoped to `allowedHosts: ["api.emailit.com"]`.
- **Zero File/DB Host Access**: All skills, lead records, and counters live exclusively inside isolated EmDash Plugin KV.
- **Secret Isolation**: `emailitApiKey` uses EmDash `type: "secret"` storage, never exposed in public JSON responses or embed scripts.

### Cryptographic & XSS Safeguards

- **Token Signing**: 72-hour unlock links use per-site random **HMAC-SHA256** keys compared via constant-time equality.
- **Static Snapshot Integrity**: Each skill displays its computed **SHA-256** fingerprint and ships as escaped static text (`escapeHtml`) with zero remote code execution.
- **Safe Embeds & URLs**: All external URLs (`demoVideoUrl`, `recommendedUrl`, `siteOrigin`) reject `javascript:` and `data:` schemes; frontend DOM nodes are built via `textContent` (zero `innerHTML`).
