# Security & Privacy

- **Zero Capabilities**: Declares `capabilities: []` and `allowedHosts: []` — cannot make outbound network requests or access host secrets.
- **Strict Input Sanitization**: Referral codes are strictly sanitized to `[a-z0-9_-]` (max 32 chars) and target paths are restricted to safe relative paths (`/`-prefixed, blocking `//` open redirects).
- **DOM-Safe Embed Script**: Uses pure `document.createElement` + `textContent` with zero `innerHTML` injection.
- **Security Contact**: Report vulnerabilities to `security@fastblog.cc`.
