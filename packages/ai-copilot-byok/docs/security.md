# Security & Privacy

This plugin is designed strictly around **least-privilege sandboxing** and **zero third-party telemetry**:

| Security Dimension | Implementation |
| :--- | :--- |
| **Capabilities** | Strictly `content:read`, `content:write`, and `network:request` |
| **Network Allowlist** | `allowedHosts: ["api.openai.com"]` — the EmDash sandbox blocks outbound calls to any other host |
| **Secret Storage** | `openaiApiKey` is declared as `type: "secret"` in `settingsSchema` and encrypted at rest by the EmDash host |
| **No Telemetry / No Proxy** | Prompts and site content never leave your EmDash Worker except for direct HTTPS calls to `api.openai.com` |
| **Zero Public Surface** | No public frontend routes, no public `<script>` injection, and zero public D1 queries |
| **Security Contact** | `security@fastblog.cc` |
