### Sandboxed Capability & Network Scope

- **Requested Capabilities**: `["network:request"]` ONLY, strictly scoped to `allowedHosts: ["api.emailit.com"]`.
- **Zero File/DB Host Access**: Contracts, Respond notes, sequences, and HMAC secrets stay isolated inside EmDash Plugin KV.
- **Secret Isolation**: `emailitApiKey` uses EmDash `type: "secret"` storage, never returned in public JSON or script embeds.

### Cryptographic & XSS Safeguards

- **Token Signing**: Accountless portal links use per-site random **HMAC-SHA256** keys verified in constant time.
- **Tamper-Evident Digest**: Completing a signature seals the canonical text, IP, and timestamp under a **SHA-256** certificate hash.
- **XSS & URL Safety**: All user-supplied values in HTML/Email/Certificates pass `escapeHtml`; URLs enforce `http(s):` only; embed scripts build nodes purely with `textContent`.