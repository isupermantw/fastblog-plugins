import type { SupportedUiLocale } from "../../../shared/block-guide-kit.js";

export type AffiliateLiteMsgKey =
	| "title"
	| "subtitle"
	| "kpi.partners"
	| "kpi.clicks"
	| "kpi.rate"
	| "embed.heading"
	| "embed.hint"
	| "preset.kol"
	| "preset.vip"
	| "form.heading"
	| "form.name"
	| "form.code"
	| "form.rate"
	| "form.target"
	| "form.submit"
	| "tax.heading"
	| "tax.gross"
	| "tax.profile"
	| "tax.union"
	| "tax.submit"
	| "tax.result"
	| "table.heading"
	| "table.colCode"
	| "table.colName"
	| "table.colRate"
	| "table.colClicks"
	| "table.colLink"
	| "table.empty"
	| "delete.btn"
	| "guide.step1"
	| "guide.step2"
	| "guide.step3"
	| "toast.preset"
	| "toast.saved"
	| "toast.deleted"
	| "toast.invalid"
	| "toast.taxCalc";

const EN: Record<AffiliateLiteMsgKey, string> = {
	title: "🤝 Affiliate Link & Tax Lite",
	subtitle: "Zero-permission EmDash affiliate link tracker, 1-line invite banner embed, Taiwan 9A/NHI/B2B payout tax calculator & 4 MCP tools.",
	"kpi.partners": "Active Partners",
	"kpi.clicks": "Tracked Clicks",
	"kpi.rate": "Default Rate",
	"embed.heading": "1-Line Tracking Script & Invite Banner Embed",
	"embed.hint": "Paste once into your site footer or landing page to capture ?ref=<code> clicks with a first-party cookie and render an optional partner invite banner.",
	"preset.kol": "✨ Load Sample KOL Partner",
	"preset.vip": "🌟 Load VIP Customer Partner",
	"form.heading": "Create or Update Affiliate Partner",
	"form.name": "Partner Name",
	"form.code": "Referral Code (e.g. eric-kol)",
	"form.rate": "Commission Rate (%)",
	"form.target": "Default Target Path (e.g. /shop)",
	"form.submit": "Save Partner",
	"tax.heading": "🇹🇼 Taiwan Affiliate Payout Tax Calculator (9A / NHI / B2B / Non-Resident)",
	"tax.gross": "Gross Payout Amount (TWD)",
	"tax.profile": "Tax Profile (tw_individual | tw_company | non_resident)",
	"tax.union": "Occupational Union NHI Exempt? (yes | no)",
	"tax.submit": "Calculate Tax & Net Payout",
	"tax.result": "Gross NT$ {gross} − Income Tax NT$ {tax} − NHI NT$ {nhi} = Net NT$ {net} ({note})",
	"table.heading": "Registered Affiliate Partners",
	"table.colCode": "Code",
	"table.colName": "Partner",
	"table.colRate": "Rate",
	"table.colClicks": "Clicks",
	"table.colLink": "Tracking Link",
	"table.empty": "No partners yet. Click a sample preset above or add your first partner!",
	"delete.btn": "Delete",
	"guide.step1": "Set your Public Site Origin and default commission rate in Plugin Settings.",
	"guide.step2": "Create a partner (or click a 1-click preset) and copy the 1-line tracking embed snippet.",
	"guide.step3": "Use the built-in Taiwan Tax Calculator or connect 4 MCP tools (affiliate-lite__*) to your AI assistant.",
	"toast.preset": "Loaded sample partner: {name} (?ref={code})",
	"toast.saved": "Saved partner {name} (?ref={code}, {rate}%)",
	"toast.deleted": "Deleted partner: {code}",
	"toast.invalid": "Please provide a valid partner name and alphanumeric referral code.",
	"toast.taxCalc": "Tax calculated: Net payout NT$ {net}",
};

const ZH_TW: Record<AffiliateLiteMsgKey, string> = {
	title: "🤝 聯盟行銷精簡版 (Affiliate Lite)",
	subtitle: "零權限 EmDash 沙盒外掛：第一方 ?ref= 點擊追蹤、一行招募橫幅嵌入碼、台灣 9A／二代健保／三聯發票即時稅務試算器與 4 支原生 MCP 工具。",
	"kpi.partners": "啟用推廣夥伴",
	"kpi.clicks": "累計有效點擊",
	"kpi.rate": "全站預設分潤",
	"embed.heading": "一行追蹤碼與聯盟招募橫幅嵌入碼",
	"embed.hint": "貼入網站頁尾或登陸頁即可自動擷取 ?ref=<code> 點擊寫入第一方 Cookie，並選擇性渲染聯盟夥伴招募橫幅。",
	"preset.kol": "✨ 載入 KOL 推廣夥伴範例",
	"preset.vip": "🌟 載入 VIP 買家夥伴範例",
	"form.heading": "新增或編輯推廣夥伴",
	"form.name": "夥伴稱呼或品牌名稱",
	"form.code": "專屬推廣代碼（例如 eric-kol）",
	"form.rate": "分潤比例 (%)",
	"form.target": "預設導向頁面路徑（例如 /shop）",
	"form.submit": "儲存推廣夥伴",
	"tax.heading": "🇹🇼 台灣聯盟分潤即時稅務試算器（9A 個人／二代健保／公司統編／外籍）",
	"tax.gross": "本次請款毛額（TWD）",
	"tax.profile": "請款人身分（tw_individual｜tw_company｜non_resident）",
	"tax.union": "具職業工會投保證明免扣二代健保？（yes｜no）",
	"tax.submit": "立即試算扣繳與實領金額",
	"tax.result": "毛額 NT$ {gross} − 所得稅 NT$ {tax} − 二代健保 NT$ {nhi} ＝ 預估實領 NT$ {net}（{note}）",
	"table.heading": "已建立的推廣夥伴清單",
	"table.colCode": "推廣代碼",
	"table.colName": "夥伴名稱",
	"table.colRate": "分潤率",
	"table.colClicks": "點擊數",
	"table.colLink": "專屬推廣網址",
	"table.empty": "目前尚無推廣夥伴，請點擊上方範例按鈕或手動新增第一位夥伴！",
	"delete.btn": "刪除",
	"guide.step1": "先至外掛設定填寫公開網站網址（Site Origin）與預設分潤比例。",
	"guide.step2": "新增推廣夥伴（或一鍵載入範例），並複製上方一行追蹤碼貼到網站。",
	"guide.step3": "使用台灣稅務試算器預估扣繳，或透過 4 支 MCP 工具（affiliate-lite__*）串接 AI 助理。",
	"toast.preset": "已載入範例夥伴：{name}（?ref={code}）",
	"toast.saved": "已儲存推廣夥伴 {name}（?ref={code}，{rate}%）",
	"toast.deleted": "已刪除夥伴：{code}",
	"toast.invalid": "請輸入有效的夥伴名稱與英數字推廣代碼。",
	"toast.taxCalc": "試算完成：預估實領 NT$ {net}",
};

const ZH_CN: Record<AffiliateLiteMsgKey, string> = {
	...ZH_TW,
	title: "🤝 联盟营销精简版 (Affiliate Lite)",
	subtitle: "零权限 EmDash 沙盒插件：第一方 ?ref= 点击追踪、一行招募横幅嵌入码、台湾 9A／二代健保／三联发票即时税务试算器与 4 支原生 MCP 工具。",
	"kpi.partners": "启用推广伙伴",
	"kpi.clicks": "累计有效点击",
	"kpi.rate": "全站默认分润",
	"embed.heading": "一行追踪码与联盟招募横幅嵌入码",
	"preset.kol": "✨ 载入 KOL 推广伙伴范例",
	"preset.vip": "🌟 载入 VIP 买家伙伴范例",
	"form.heading": "新增或编辑推广伙伴",
	"form.submit": "保存推广伙伴",
	"tax.submit": "立即试算扣缴与实领金额",
	"delete.btn": "删除",
};

const JA: Record<AffiliateLiteMsgKey, string> = {
	...EN,
	title: "🤝 アフィリエイト Lite (Affiliate Lite)",
	subtitle: "権限不要の EmDash サンドボックス：ファーストパーティ ?ref= クリック計測、1行埋め込みバナー、台湾税務計算機＆4本のMCPツール。",
	"kpi.partners": "稼働パートナー",
	"kpi.clicks": "計測クリック数",
	"kpi.rate": "標準報酬率",
	"preset.kol": "✨ KOLサンプル読込",
	"preset.vip": "🌟 VIP顧客サンプル読込",
	"form.submit": "パートナー保存",
	"tax.submit": "税額と支払額を試算",
	"delete.btn": "削除",
};

const KO: Record<AffiliateLiteMsgKey, string> = {
	...EN,
	title: "🤝 제휴 마케팅 Lite (Affiliate Lite)",
	subtitle: "무권한 EmDash 샌드박스: 퍼스트파티 ?ref= 클릭 추적, 1줄 배너 임베드, 대만 세무 계산기 및 4개 MCP 도구.",
	"kpi.partners": "활성 파트너",
	"kpi.clicks": "추적 클릭 수",
	"kpi.rate": "기본 수수료율",
	"preset.kol": "✨ KOL 샘플 불러오기",
	"preset.vip": "🌟 VIP 고객 샘플 불러오기",
	"form.submit": "파트너 저장",
	"tax.submit": "세액 및 실수령액 계산",
	"delete.btn": "삭제",
};

const ES: Record<AffiliateLiteMsgKey, string> = {
	...EN,
	title: "🤝 Affiliate Link & Tax Lite",
	subtitle: "Plugin EmDash sin permisos: seguimiento ?ref=, banner en 1 línea, calculadora fiscal de Taiwán (9A/NHI/B2B) y 4 herramientas MCP.",
	"kpi.partners": "Socios activos",
	"kpi.clicks": "Clics registrados",
	"kpi.rate": "Comisión base",
	"form.submit": "Guardar socio",
	"tax.submit": "Calcular impuestos",
	"delete.btn": "Eliminar",
};

const FR: Record<AffiliateLiteMsgKey, string> = {
	...EN,
	title: "🤝 Affiliate Link & Tax Lite",
	subtitle: "Plugin EmDash sans permission : suivi ?ref=, bannière 1 ligne, calculateur fiscal Taïwan (9A/NHI/B2B) et 4 outils MCP.",
	"kpi.partners": "Partenaires actifs",
	"kpi.clicks": "Clics suivis",
	"kpi.rate": "Taux par défaut",
	"form.submit": "Enregistrer",
	"tax.submit": "Calculer les taxes",
	"delete.btn": "Supprimer",
};

const DE: Record<AffiliateLiteMsgKey, string> = {
	...EN,
	title: "🤝 Affiliate Link & Tax Lite",
	subtitle: "Berechtigungsfreies EmDash-Plugin: ?ref=-Klicktracking, 1-Zeilen-Banner, Taiwan-Steuerrechner (9A/NHI/B2B) & 4 MCP-Tools.",
	"kpi.partners": "Aktive Partner",
	"kpi.clicks": "Erfasste Klicks",
	"kpi.rate": "Standardrate",
	"form.submit": "Partner speichern",
	"tax.submit": "Steuer berechnen",
	"delete.btn": "Löschen",
};

export const AFFILIATE_LITE_MESSAGES: Record<SupportedUiLocale, Record<AffiliateLiteMsgKey, string>> = {
	en: EN,
	"zh-TW": ZH_TW,
	"zh-CN": ZH_CN,
	ja: JA,
	ko: KO,
	es: ES,
	fr: FR,
	de: DE,
};
