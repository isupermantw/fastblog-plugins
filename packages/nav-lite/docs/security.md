# Security & Privacy

- **Zero External Network Access**: Declares `capabilities: []` and `allowedHosts: []`.
- **Strict URL Sanitization**: Blocks `javascript:`, `data:`, and protocol-relative `//` URLs to prevent XSS and open redirects.
- **Scoped Permissions**: Admin & MCP mutations require `plugins:manage`; the public embed endpoint is strictly read-only.
- **Security Contact**: Report vulnerabilities to `security@fastblog.cc`.
