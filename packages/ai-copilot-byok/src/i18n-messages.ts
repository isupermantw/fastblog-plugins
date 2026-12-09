import type { SandboxUiLocale } from "../../../shared/block-guide-kit.js";

export type CopilotByokMsgKey =
	| "title"
	| "subtitle"
	| "tabChat"
	| "tabConnect"
	| "tabPlaybooks"
	| "keyMissing"
	| "keyReady"
	| "promptLabel"
	| "promptPlaceholder"
	| "sendBtn"
	| "clearBtn"
	| "lastReplyHeading"
	| "noReplyYet"
	| "playbooksHeading"
	| "runPlaybookBtn"
	| "connectHeading"
	| "connectDesc"
	| "mcpEndpointLabel"
	| "claudeHint"
	| "chatgptHint"
	| "cursorHint"
	| "guideStep1"
	| "guideStep2"
	| "guideStep3";

const ZH_TW: Record<CopilotByokMsgKey, string> = {
	title: "🤖 AI Copilot & MCP 遙控精靈 (OpenAI BYOK)",
	subtitle: "MIT 開源 EmDash 沙盒外掛：自備 OpenAI API Key 站內對話、一鍵內容營運任務卡與 Claude 手機／ChatGPT／Cursor 60 秒 MCP 連線精靈。",
	tabChat: "💬 AI 副駕對話",
	tabConnect: "📱 MCP 外接精靈",
	tabPlaybooks: "⚡ 一鍵任務卡",
	keyMissing: "尚未設定 OpenAI API Key，請先到本外掛設定頁貼入 BYOK 金鑰（僅直連 api.openai.com）。",
	keyReady: "OpenAI BYOK 已就緒",
	promptLabel: "輸入給 AI 副駕的指令（自動帶入最新文章脈絡）",
	promptPlaceholder: "例如：幫我盤點最新 5 篇文章的 SEO 標題優化建議...",
	sendBtn: "送出指令",
	clearBtn: "清空對話",
	lastReplyHeading: "AI 副駕最新回覆",
	noReplyYet: "尚未發起對話，可直接在上方輸入指令或點選「⚡ 一鍵任務卡」。",
	playbooksHeading: "⚡ 一鍵內容與營運任務卡",
	runPlaybookBtn: "立即執行",
	connectHeading: "📱 60 秒連上 Claude 手機語音、ChatGPT 與 Cursor",
	connectDesc: "EmDash 原生內建 MCP（Streamable HTTP + OAuth 2.1 + PAT），讓你隨時用手機或 IDE 直接控制網站。",
	mcpEndpointLabel: "你的網站 MCP 端點網址",
	claudeHint: "Claude App（Free 上限 1 個／Pro 皆可用）：在網頁版前往 claude.ai/customize/connectors（自訂 ＞ 連接器 → + 新增 → 新增自訂連接器）貼上 MCP 網址授權，iOS／Android 手機 App 自動同步語音遙控。",
	chatgptHint: "ChatGPT Business／Enterprise：直接於網頁版 Connectors 連結 OAuth 2.1 端點。",
	cursorHint: "Cursor／Antigravity：將下方 JSON 貼入 .cursor/mcp.json 並填入個人權杖 (ec_pat_)。",
	guideStep1: "在外掛設定頁填入 OpenAI API Key (BYOK)",
	guideStep2: "前往「💬 AI 副駕對話」執行第一張營運任務卡",
	guideStep3: "前往「📱 MCP 外接精靈」複製網址並連上 Claude 手機 App",
};

const EN: Record<CopilotByokMsgKey, string> = {
	title: "🤖 AI Copilot & MCP Connect Wizard (OpenAI BYOK)",
	subtitle: "MIT open-source EmDash Sandbox plugin: OpenAI BYOK site-aware chat, 1-click ops playbooks, and 60-second Claude Mobile / ChatGPT / Cursor MCP setup.",
	tabChat: "💬 AI Copilot",
	tabConnect: "📱 MCP Wizard",
	tabPlaybooks: "⚡ Playbooks",
	keyMissing: "OpenAI API Key not configured. Add your BYOK key in plugin settings (strictly allowlisted to api.openai.com).",
	keyReady: "OpenAI BYOK Ready",
	promptLabel: "Ask your AI Copilot (automatically includes latest posts context)",
	promptPlaceholder: "e.g., Audit my 5 latest posts and suggest stronger SEO titles...",
	sendBtn: "Send Prompt",
	clearBtn: "Clear Chat",
	lastReplyHeading: "Latest Copilot Response",
	noReplyYet: "No messages yet. Type a prompt above or launch a 1-click playbook.",
	playbooksHeading: "⚡ 1-Click Editorial & Ops Playbooks",
	runPlaybookBtn: "Run Now",
	connectHeading: "📱 Connect Claude Mobile, ChatGPT & Cursor in 60s",
	connectDesc: "EmDash natively speaks MCP (Streamable HTTP + OAuth 2.1 + PAT) so you can control your site from mobile voice or IDE.",
	mcpEndpointLabel: "Your Site MCP Endpoint URL",
	claudeHint: "Claude App (Free & Pro): Open claude.ai/customize/connectors (Customize → Connectors → + Add → Add custom connector) in Claude Web and paste this MCP URL; it auto-syncs to Claude iOS/Android for voice control.",
	chatgptHint: "ChatGPT Business/Enterprise: Connect via Web Connectors using OAuth 2.1 PKCE.",
	cursorHint: "Cursor / Antigravity: Paste the JSON below into .cursor/mcp.json with your ec_pat_ token.",
	guideStep1: "Add your OpenAI API Key (BYOK) in plugin settings",
	guideStep2: "Run your first ops playbook in AI Copilot",
	guideStep3: "Copy your MCP endpoint in MCP Wizard to connect Claude Mobile",
};

const ZH_CN: Record<CopilotByokMsgKey, string> = {
	...ZH_TW,
	title: "🤖 AI Copilot & MCP 遥控向导 (OpenAI BYOK)",
	subtitle: "MIT 开源 EmDash 沙盒插件：自备 OpenAI API Key 站内对话、一键内容运营任务卡与 Claude 手机／ChatGPT／Cursor 60 秒 MCP 连接向导。",
	tabChat: "💬 AI 副驾对话",
	tabConnect: "📱 MCP 外接向导",
	tabPlaybooks: "⚡ 一键任务卡",
	keyMissing: "尚未设置 OpenAI API Key，请先到本插件设置页填入 BYOK 密钥（仅直连 api.openai.com）。",
	sendBtn: "发送指令",
	clearBtn: "清空对话",
	lastReplyHeading: "AI 副驾最新回复",
	connectHeading: "📱 60 秒连上 Claude 手机语音、ChatGPT 与 Cursor",
};

const JA: Record<CopilotByokMsgKey, string> = {
	...EN,
	title: "🤖 AI コパイロット & MCP 連携ウィザード (OpenAI BYOK)",
	tabChat: "💬 AI コパイロット",
	tabConnect: "📱 MCP 連携",
	tabPlaybooks: "⚡ プレイブック",
	sendBtn: "送信",
	clearBtn: "クリア",
	runPlaybookBtn: "実行",
};

const KO: Record<CopilotByokMsgKey, string> = {
	...EN,
	title: "🤖 AI 코파일럿 & MCP 연결 마법사 (OpenAI BYOK)",
	tabChat: "💬 AI 코파일럿",
	tabConnect: "📱 MCP 마법사",
	tabPlaybooks: "⚡ 플레이북",
	sendBtn: "전송",
	clearBtn: "초기화",
	runPlaybookBtn: "실행",
};

const ES: Record<CopilotByokMsgKey, string> = {
	...EN,
	title: "🤖 Copiloto IA & Asistente MCP (OpenAI BYOK)",
	tabChat: "💬 Copiloto IA",
	tabConnect: "📱 Asistente MCP",
	tabPlaybooks: "⚡ Playbooks",
	sendBtn: "Enviar",
	clearBtn: "Limpiar",
	runPlaybookBtn: "Ejecutar",
};

const FR: Record<CopilotByokMsgKey, string> = {
	...EN,
	title: "🤖 Copilote IA & Assistant MCP (OpenAI BYOK)",
	tabChat: "💬 Copilote IA",
	tabConnect: "📱 Assistant MCP",
	tabPlaybooks: "⚡ Playbooks",
	sendBtn: "Envoyer",
	clearBtn: "Effacer",
	runPlaybookBtn: "Lancer",
};

const DE: Record<CopilotByokMsgKey, string> = {
	...EN,
	title: "🤖 AI Copilot & MCP-Assistent (OpenAI BYOK)",
	tabChat: "💬 AI Copilot",
	tabConnect: "📱 MCP-Assistent",
	tabPlaybooks: "⚡ Playbooks",
	sendBtn: "Senden",
	clearBtn: "Leeren",
	runPlaybookBtn: "Starten",
};

export const COPILOT_BYOK_MESSAGES: Record<SandboxUiLocale, Record<CopilotByokMsgKey, string>> = {
	"zh-TW": ZH_TW,
	"zh-CN": ZH_CN,
	en: EN,
	ja: JA,
	ko: KO,
	es: ES,
	fr: FR,
	de: DE,
};
