# Security

- **Zero outbound network access** (`allowedHosts: []`, `capabilities: []`).
- **Admin mutations & MCP routes** strictly enforce `plugins:manage` permission.
- **URL sanitization**: Meeting room URLs accept only `https://` or `http://` schemes; all visitor inputs are HTML-escaped on render.
- Report security issues to `security@fastblog.cc`.
