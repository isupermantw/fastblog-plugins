### Security & Privacy

- **Zero External Capabilities**: `capabilities: []` and `allowedHosts: []` — this plugin cannot make outbound HTTP requests or access your site's database outside its own isolated KV namespace.
- **Strict Permission Checks**: All admin actions and MCP routes require `plugins:manage` authentication.
- **XSS-Safe Rendering**: Public embeds sanitize all text via `.textContent` and strictly restrict CTA links to `http:`/`https:` schemes.
- **Vulnerability Disclosure**: Report security issues to `security@fastblog.cc`.
