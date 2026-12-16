### Changelog

#### 0.1.4
- Made `embed-js` a 100% static JS constant with zero runtime string interpolation, same-origin API requests, and `X-Content-Type-Options: nosniff`.

#### 0.1.3
- Replaced full-screen `document.body` overlay with container-scoped click-to-zoom toggle; refreshed frontend viewer screenshot.

#### 0.1.2
- Removed hardcoded external preset URLs and clipboard/location access; added `referrerPolicy="no-referrer"` and input length bounds.

#### 0.1.1
- Enforced strict `http:`/`https:` URL validation in MCP schemas and embed script; replaced `innerHTML` and `.onclick` with `textContent` and `addEventListener`; marked `delete_visual` as `destructive: true`.

#### 0.1.0
- Initial MIT release of **Visual Hub Lite** (`@plugins.fastblog.cc/visual-hub-lite`) with 3 viewers (`infographic`, `comic`, `slide`), 8-locale UI, and 4 MCP tools.
