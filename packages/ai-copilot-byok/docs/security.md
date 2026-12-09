# Security & Permissions

- **Strict Network Allowlist**: `allowedHosts: ["api.openai.com"]` only. Your OpenAI API key is encrypted by the EmDash host and never sent to any third-party relay.
- **Least Privilege**: Requests only `content:read`, `content:write`, and `network:request`.
- **Zero Public Page Overhead**: Runs strictly in the EmDash admin studio and MCP routes.
