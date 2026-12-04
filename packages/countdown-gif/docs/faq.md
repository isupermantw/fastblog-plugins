### Why does every GIF and `/go` URL include `?sig=`?
HMAC-SHA256 signatures prevent visitors from editing timestamps in the query string to extend a promotion. Tampered requests return `403 Forbidden`.

### Does Gmail's image proxy break the countdown?
No. Responses use `Cache-Control: public, max-age=30` and 60-second multi-frame GIF animation so opening an email immediately shows live ticking movement.

### Are Chinese expired labels supported?
Yes! Built-in bitmap glyphs render `OFFER EXPIRED`, `DOORS CLOSED`, `DEAL ENDED`, `優惠已截止`, `報名已結束`, and `活動已結束` with zero font downloads.

### Does this plugin require FastBlog Pro?
No. It is a 100% standalone MIT open-source plugin for any EmDash v1.5+ site.
