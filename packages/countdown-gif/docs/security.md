### Trust Contract
- **Capabilities:** `[]` (Zero special capabilities)
- **Allowed Hosts:** `[]` (Zero outbound network requests)
- **Storage:** Plugin-private KV only (`signing_secret` + `timer:*` records)

All GIF89a rendering and HMAC-SHA256 signing execute strictly inside the isolated EmDash Worker sandbox. Report security issues to `security@fastblog.cc`.
