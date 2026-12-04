### Is my OpenAI API Key ever sent to FastBlog or third parties?
Never. `allowedHosts` is strictly locked to `api.openai.com` and enforced by the EmDash Worker sandbox.

### Will PortableText bold text, links, or tables break?
No. Inline marks and URLs are masked with verified placeholders before translation and restored cleanly.

### Are translated posts linked for SEO hreflang?
Yes! Every created translation joins the source entry's `translationGroup` via EmDash's native `translationOf` option.
