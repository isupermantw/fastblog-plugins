export interface ParsedWpPost {
	title: string;
	slug: string;
	postType: string;
	status: string;
	excerpt: string;
	html: string;
	oldPath: string;
}

function unwrapCdata(raw: string): string {
	const trimmed = raw.trim();
	const m = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(trimmed);
	return m ? m[1]! : trimmed;
}

function decodeEntities(raw: string): string {
	return raw
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, "\"")
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&nbsp;/g, " ");
}

function extractTag(block: string, tag: string): string {
	const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
	const m = re.exec(block);
	return m ? decodeEntities(unwrapCdata(m[1]!)).trim() : "";
}

function slugify(raw: string): string {
	const clean = raw
		.toLowerCase()
		.replace(/[^a-z0-9\u4e00-\u9fff_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80);
	return clean || `wp-post-${Math.floor(Math.random() * 9000 + 1000)}`;
}

export function parseWxrXml(xml: string, maxItems = 20): ParsedWpPost[] {
	const items: ParsedWpPost[] = [];
	const itemRe = /<item>([\s\S]*?)<\/item>/gi;
	let match: RegExpExecArray | null;
	while ((match = itemRe.exec(xml)) !== null) {
		const chunk = match[1] || "";
		const postType = extractTag(chunk, "wp:post_type") || "post";
		if (postType !== "post" && postType !== "page") continue;
		const title = extractTag(chunk, "title");
		if (!title) continue;
		const rawSlug = extractTag(chunk, "wp:post_name") || slugify(title);
		const slug = slugify(rawSlug);
		const status = extractTag(chunk, "wp:status") || "draft";
		const html = extractTag(chunk, "content:encoded");
		const excerpt = extractTag(chunk, "excerpt:encoded");
		const link = extractTag(chunk, "link");
		let oldPath = `/${slug}`;
		if (link) {
			try {
				oldPath = new URL(link).pathname || oldPath;
			} catch {
				// keep fallback
			}
		}
		items.push({ title, slug, postType, status, excerpt, html, oldPath });
		if (items.length >= maxItems) break;
	}
	return items;
}

export function htmlToPortableText(html: string): Array<Record<string, unknown>> {
	const cleaned = String(html || "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<script[\s\S]*?<\/script>/gi, "")
		.replace(/<style[\s\S]*?<\/style>/gi, "")
		.trim();
	if (!cleaned) return [];

	const blocks: Array<Record<string, unknown>> = [];
	const tokenRe = /<(h[1-4]|p|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi;
	let m: RegExpExecArray | null;
	let idx = 0;

	while ((m = tokenRe.exec(cleaned)) !== null) {
		const tag = (m[1] || "p").toLowerCase();
		const text = decodeEntities((m[2] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
		if (!text) continue;
		idx++;
		const style =
			tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4" || tag === "blockquote"
				? tag
				: "normal";
		blocks.push({
			_type: "block",
			_key: `wp_${idx}`,
			style,
			...(tag === "li" ? { listItem: "bullet", level: 1 } : {}),
			markDefs: [],
			children: [{ _type: "span", _key: `sp_${idx}`, text, marks: [] }],
		});
	}

	if (blocks.length === 0) {
		const plain = decodeEntities(cleaned.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
		if (plain) {
			blocks.push({
				_type: "block",
				_key: "wp_1",
				style: "normal",
				markDefs: [],
				children: [{ _type: "span", _key: "sp_1", text: plain, marks: [] }],
			});
		}
	}
	return blocks;
}

export function buildRedirectCsv(posts: ParsedWpPost[]): string {
	const lines = ["old_path,new_path"];
	for (const p of posts) {
		const safeOld = p.oldPath.replace(/["\r\n,]/g, "");
		const safeNew = `/posts/${p.slug}`;
		if (safeOld && safeOld !== safeNew) {
			lines.push(`${safeOld},${safeNew}`);
		}
	}
	return lines.join("\n");
}
