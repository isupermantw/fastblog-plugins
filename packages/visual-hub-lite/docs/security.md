### Security & Privacy Model

- **Zero External Network Calls**: Declared with `"capabilities": []` and `"allowedHosts": []`. The sandbox worker cannot make outbound HTTP requests.
- **Strict URL Validation**: Every image URL and optional download URL is validated via `new URL(...)` to allow only `https:` or `http:` schemes (blocking `javascript:`, `data:`, and malformed URIs).
- **Safe DOM Rendering**: The lightweight frontend embed script uses `document.createElement` and `textContent` exclusively (zero `innerHTML` string interpolation of untrusted data), preventing XSS.
- **Admin Permission Guard**: All admin UI actions and MCP tools require `plugins:manage`. Only the read-only public viewer endpoints (`public-visual` and `embed-js`) are publicly accessible with 60-second edge cache headers.
- **Security Contact**: Report vulnerabilities to `security@fastblog.cc`.
