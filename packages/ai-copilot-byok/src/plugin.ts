import {
	pluginRoute,
	type PluginContext,
	type SandboxedPlugin,
	type SandboxedRouteContext,
} from "emdash/plugin";
import {
	blocks,
	elements,
	type Block,
	type BlockInteraction,
	type BlockResponse,
} from "@emdash-cms/blocks/server";
import { z } from "zod";
import {
	buildGuideKitBlocks,
	buildLocaleSwitcherMenu,
	handleGuideKitAction,
	loadGuideKitState,
	resolveSandboxUiLocale,
} from "../../../shared/block-guide-kit.js";
import { COPILOT_BYOK_MESSAGES, type CopilotByokMsgKey } from "./i18n-messages.js";

const KV_LAST_REPLY = "copilot:last_reply";
const KV_LAST_PROMPT = "copilot:last_prompt";
const KV_ACTIVE_TAB = "copilot:active_tab";

export const COPILOT_BYOK_PLAYBOOKS = [
	{
		id: "seo_audit",
		icon: "🔍",
		title: { "zh-TW": "最新 5 篇文章 SEO 標題體檢", en: "SEO Audit of Latest 5 Posts" },
		prompt: {
			"zh-TW": "請根據我網站最新發佈的文章清單，針對每篇文章提出 1 個更具點擊率的 SEO 標題與 Meta Description 建議。",
			en: "Review my latest published posts and propose 1 higher-CTR SEO title and meta description per post.",
		},
	},
	{
		id: "content_calendar",
		icon: "📅",
		title: { "zh-TW": "規劃下週 3 篇高轉換主題", en: "Plan Next Week's 3 High-Intent Topics" },
		prompt: {
			"zh-TW": "請根據我網站現有文章主題，規劃下週 3 篇能帶來自然搜尋流量的新文章大綱與關鍵字。",
			en: "Based on my existing posts, propose 3 high-intent SEO article outlines and target keywords for next week.",
		},
	},
	{
		id: "newsletter_digest",
		icon: "📧",
		title: { "zh-TW": "最新文章轉本週電子報大綱", en: "Turn Latest Posts Into Weekly Newsletter" },
		prompt: {
			"zh-TW": "請將我網站最新 5 篇文章濃縮成一封高開信率的每週精選電子報標題、開場白與分段重點。",
			en: "Condense my 5 latest posts into a high-open-rate weekly newsletter subject line, intro, and key takeaways.",
		},
	},
	{
		id: "draft_review",
		icon: "✍️",
		title: { "zh-TW": "檢查草稿清單並建議發佈順序", en: "Review Drafts & Publishing Order" },
		prompt: {
			"zh-TW": "請檢查我目前的草稿與最新文章，建議接下來優先完善並發佈哪幾篇內容。",
			en: "Review my current drafts and published posts and recommend the top priority publishing order.",
		},
	},
];

export function buildMcpConnectGuide(rawOrigin?: string) {
	const origin = String(rawOrigin || "https://your-site.example.com").trim().replace(/\/+$/, "");
	const mcpUrl = `${origin}/_emdash/api/mcp`;
	const oauthDiscoveryUrl = `${origin}/.well-known/oauth-authorization-server/_emdash`;
	const cursorJson = JSON.stringify(
		{
			mcpServers: {
				emdash: {
					url: mcpUrl,
					headers: { Authorization: "Bearer YOUR_EC_PAT_TOKEN" },
				},
			},
		},
		null,
		2,
	);
	return { origin, mcpUrl, oauthDiscoveryUrl, cursorJson };
}

async function loadSettings(ctx: PluginContext) {
	const apiKey = String((await ctx.settings.get("openaiApiKey")) || "").trim();
	const model = String((await ctx.settings.get("model")) || "gpt-6-luna").trim() || "gpt-6-luna";
	const siteOrigin = String((await ctx.settings.get("siteOrigin")) || "").trim();
	return { apiKey, model, siteOrigin };
}

async function fetchRecentPostsContext(ctx: PluginContext, limit = 8): Promise<Array<{ id: string; title: string; slug: string; status: string }>> {
	try {
		const res = await ctx.content.list("posts", { limit });
		const items = Array.isArray(res?.items) ? res.items : [];
		return items.map((item: any) => ({
			id: String(item.id || ""),
			title: String(item.data?.title || item.title || item.slug || ""),
			slug: String(item.slug || ""),
			status: String(item.status || "published"),
		}));
	} catch {
		return [];
	}
}

export async function callOpenAiByok(opts: {
	apiKey: string;
	model: string;
	prompt: string;
	postsContext: Array<{ id: string; title: string; slug: string; status: string }>;
	fetchImpl?: typeof fetch;
}): Promise<string> {
	if (!opts.apiKey) {
		throw new Error("OpenAI API Key is required in plugin settings.");
	}
	const usesCompletionTokens = /^(?:gpt-5|gpt-6|o1|o3|o4)/i.test(opts.model);
	const isGpt6Luna = /^gpt-6-luna/i.test(opts.model);
	const contextLines = opts.postsContext.length
		? opts.postsContext.map((p, i) => `${i + 1}. [${p.status}] ${p.title} (/posts/${p.slug})`).join("\n")
		: "(No posts found yet)";

	const payload: Record<string, unknown> = {
		model: opts.model,
		messages: [
			{
				role: "system",
				content: `You are an open-source EmDash CMS AI Copilot (BYOK). Respond concisely in the user's language using clear bullet points.\n\nLatest site posts:\n${contextLines}`,
			},
			{ role: "user", content: opts.prompt },
		],
		...(usesCompletionTokens
			? { max_completion_tokens: 1400, ...(isGpt6Luna ? { temperature: 1, reasoning_effort: "none" } : {}) }
			: { max_tokens: 1400, temperature: 0.3 }),
	};

	const doFetch = opts.fetchImpl || fetch;
	const res = await doFetch("https://api.openai.com/v1/chat/completions", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${opts.apiKey}`,
		},
		body: JSON.stringify(payload),
	});
	const json: any = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(json?.error?.message || `OpenAI HTTP ${res.status}`);
	}
	return String(json?.choices?.[0]?.message?.content || "").trim() || "(Empty response)";
}

async function renderCopilotPage(ctx: PluginContext, flashMessage?: string): Promise<BlockResponse> {
	const uiLocale = await resolveSandboxUiLocale(ctx);
	const dict = COPILOT_BYOK_MESSAGES[uiLocale] || COPILOT_BYOK_MESSAGES.en;
	const t = (k: CopilotByokMsgKey) => dict[k] || COPILOT_BYOK_MESSAGES.en[k] || k;
	const settings = await loadSettings(ctx);
	const activeTab = String((await ctx.kv.get(KV_ACTIVE_TAB)) || "chat");
	const lastReply = String((await ctx.kv.get(KV_LAST_REPLY)) || "");
	const lastPrompt = String((await ctx.kv.get(KV_LAST_PROMPT)) || "");
	const guideState = await loadGuideKitState(ctx);
	const wizard = buildMcpConnectGuide(settings.siteOrigin);

	const out: Block[] = [
		blocks.header(t("title"), t("subtitle")),
		...buildLocaleSwitcherMenu(uiLocale),
		...buildGuideKitBlocks({
			locale: uiLocale,
			state: guideState,
			steps: [
				{ id: "key", label: t("guideStep1"), done: Boolean(settings.apiKey) },
				{ id: "chat", label: t("guideStep2"), done: Boolean(lastReply) },
				{ id: "mcp", label: t("guideStep3"), done: activeTab === "connect" },
			],
		}),
		blocks.actions([
			elements.button(t("tabChat"), { actionId: "tab_chat", style: activeTab === "chat" ? "primary" : "default" }),
			elements.button(t("tabPlaybooks"), { actionId: "tab_playbooks", style: activeTab === "playbooks" ? "primary" : "default" }),
			elements.button(t("tabConnect"), { actionId: "tab_connect", style: activeTab === "connect" ? "primary" : "default" }),
		]),
	];

	if (flashMessage) {
		out.push(blocks.section(flashMessage));
	}

	if (!settings.apiKey) {
		out.push(blocks.section(`⚠️ ${t("keyMissing")}`));
	} else {
		out.push(blocks.section(`✅ ${t("keyReady")} · Model: \`${settings.model}\``));
	}

	if (activeTab === "chat") {
		out.push(
			blocks.input(t("promptLabel"), {
				blockId: "copilot_prompt_block",
				element: elements.textInput({
					actionId: "copilot_prompt_input",
					placeholder: t("promptPlaceholder"),
					multiline: true,
				}),
			}),
			blocks.actions([
				elements.button(t("sendBtn"), { actionId: "send_prompt", style: "primary" }),
				elements.button(t("clearBtn"), { actionId: "clear_chat", style: "default" }),
			]),
			blocks.divider(),
			blocks.section(
				lastReply
					? `**${t("lastReplyHeading")}**\n\n> ${lastPrompt}\n\n${lastReply}`
					: t("noReplyYet"),
			),
		);
	} else if (activeTab === "playbooks") {
		out.push(blocks.section(`### ${t("playbooksHeading")}`));
		for (const pb of COPILOT_BYOK_PLAYBOOKS) {
			const pbTitle = uiLocale === "zh-TW" || uiLocale === "zh-CN" ? pb.title["zh-TW"] : pb.title.en;
			const pbPrompt = uiLocale === "zh-TW" || uiLocale === "zh-CN" ? pb.prompt["zh-TW"] : pb.prompt.en;
			out.push(
				blocks.section(`${pb.icon} **${pbTitle}**\n\n${pbPrompt}`),
				blocks.actions([
					elements.button(t("runPlaybookBtn"), {
						actionId: `run_pb_${pb.id}`,
						style: "primary",
					}),
				]),
			);
		}
	} else {
		out.push(
			blocks.section(`### ${t("connectHeading")}\n\n${t("connectDesc")}`),
			blocks.section(`**${t("mcpEndpointLabel")}**\n\`${wizard.mcpUrl}\``),
			blocks.section(`**Claude App**: ${t("claudeHint")}`),
			blocks.section(`**ChatGPT Business**: ${t("chatgptHint")}\n\`${wizard.oauthDiscoveryUrl}\``),
			blocks.section(`**Cursor / Antigravity**: ${t("cursorHint")}\n\`\`\`json\n${wizard.cursorJson}\n\`\`\``),
		);
	}

	return { blocks: out };
}

async function handleCopilotAction(ctx: PluginContext, interaction: BlockInteraction): Promise<BlockResponse> {
	const handledGuide = await handleGuideKitAction(ctx, interaction);
	if (handledGuide) return renderCopilotPage(ctx);

	const actionId = String(interaction.actionId || "");
	if (actionId === "tab_chat") {
		await ctx.kv.set(KV_ACTIVE_TAB, "chat");
		return renderCopilotPage(ctx);
	}
	if (actionId === "tab_playbooks") {
		await ctx.kv.set(KV_ACTIVE_TAB, "playbooks");
		return renderCopilotPage(ctx);
	}
	if (actionId === "tab_connect") {
		await ctx.kv.set(KV_ACTIVE_TAB, "connect");
		return renderCopilotPage(ctx);
	}
	if (actionId === "clear_chat") {
		await ctx.kv.set(KV_LAST_REPLY, "");
		await ctx.kv.set(KV_LAST_PROMPT, "");
		return renderCopilotPage(ctx);
	}
	if (actionId === "send_prompt" || actionId.startsWith("run_pb_")) {
		const settings = await loadSettings(ctx);
		const uiLocale = await resolveSandboxUiLocale(ctx);
		let prompt = "";
		if (actionId.startsWith("run_pb_")) {
			const pbId = actionId.replace("run_pb_", "");
			const pb = COPILOT_BYOK_PLAYBOOKS.find((p) => p.id === pbId);
			if (pb) {
				prompt = uiLocale === "zh-TW" || uiLocale === "zh-CN" ? pb.prompt["zh-TW"] : pb.prompt.en;
			}
		} else {
			prompt = String(
				interaction.values?.copilot_prompt_block?.copilot_prompt_input || "",
			).trim();
		}
		if (!prompt) return renderCopilotPage(ctx, "⚠️ Please enter a prompt first.");
		try {
			const postsContext = await fetchRecentPostsContext(ctx, 8);
			const reply = await callOpenAiByok({
				apiKey: settings.apiKey,
				model: settings.model,
				prompt,
				postsContext,
			});
			await ctx.kv.set(KV_ACTIVE_TAB, "chat");
			await ctx.kv.set(KV_LAST_PROMPT, prompt);
			await ctx.kv.set(KV_LAST_REPLY, reply);
			return renderCopilotPage(ctx);
		} catch (err: any) {
			return renderCopilotPage(ctx, `❌ ${String(err?.message || err)}`);
		}
	}
	return renderCopilotPage(ctx);
}

const plugin: SandboxedPlugin = {
	routes: {
		admin: pluginRoute({
			methods: ["GET", "POST"],
			permission: "plugins:manage",
			handler: async (ctx: SandboxedRouteContext) => {
				if (ctx.method === "POST" && ctx.input && typeof ctx.input === "object") {
					return handleCopilotAction(ctx, ctx.input as BlockInteraction);
				}
				return renderCopilotPage(ctx);
			},
		}),
		"mcp-ask": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			handler: async (ctx: SandboxedRouteContext) => {
				const b = (ctx.input && typeof ctx.input === "object" ? ctx.input : {}) as Record<string, unknown>;
				const prompt = String(b.prompt || "").trim();
				if (!prompt) throw new Error("prompt is required");
				const settings = await loadSettings(ctx);
				const postsContext = await fetchRecentPostsContext(ctx, 8);
				const reply = await callOpenAiByok({
					apiKey: settings.apiKey,
					model: settings.model,
					prompt,
					postsContext,
				});
				return { ok: true, model: settings.model, reply };
			},
		}),
		"mcp-playbooks": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			handler: async () => ({ ok: true, playbooks: COPILOT_BYOK_PLAYBOOKS }),
		}),
		"mcp-connect-guide": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			handler: async (ctx: SandboxedRouteContext) => {
				const b = (ctx.input && typeof ctx.input === "object" ? ctx.input : {}) as Record<string, unknown>;
				const settings = await loadSettings(ctx);
				return {
					ok: true,
					...buildMcpConnectGuide(String(b.siteOrigin || settings.siteOrigin || "")),
				};
			},
		}),
		"mcp-audit-posts": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			handler: async (ctx: SandboxedRouteContext) => {
				const b = (ctx.input && typeof ctx.input === "object" ? ctx.input : {}) as Record<string, unknown>;
				const limit = Math.min(30, Math.max(1, Number(b.limit || 10)));
				const posts = await fetchRecentPostsContext(ctx, limit);
				return { ok: true, count: posts.length, posts };
			},
		}),
	},

	mcp: {
		tools: {
			ask_copilot: {
				description: "Ask the OpenAI BYOK Copilot a question with recent site posts context.",
				route: "mcp-ask",
				input: z.object({ prompt: z.string().min(1) }),
				destructive: false,
			},
			list_playbooks: {
				description: "List built-in 1-click editorial and operations playbooks.",
				route: "mcp-playbooks",
				input: z.object({}),
				destructive: false,
			},
			get_mcp_connect_guide: {
				description: "Generate ready-to-copy MCP endpoints and configs for Claude Mobile, ChatGPT, and Cursor.",
				route: "mcp-connect-guide",
				input: z.object({ siteOrigin: z.string().optional() }),
				destructive: false,
			},
			audit_recent_posts: {
				description: "Inspect the latest published and draft posts on this EmDash site.",
				route: "mcp-audit-posts",
				input: z.object({ limit: z.number().int().min(1).max(30).optional() }),
				destructive: false,
			},
		},
	},
};

export default plugin;
