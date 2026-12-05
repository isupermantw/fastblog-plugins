import type { SupportedUiLocale } from "../../../shared/block-guide-kit.js";

export type PageBuilderLiteMsgKey =
	| "title"
	| "subtitle"
	| "kpi.pages"
	| "kpi.sections"
	| "kpi.theme"
	| "form.heading"
	| "form.title"
	| "form.subtitle"
	| "form.ctaLabel"
	| "form.ctaUrl"
	| "form.theme"
	| "form.blocks"
	| "form.submit"
	| "preset.sales"
	| "preset.lead"
	| "table.heading"
	| "table.colSlug"
	| "table.colTitle"
	| "table.colBlocks"
	| "table.colTheme"
	| "table.colUpdated"
	| "table.empty"
	| "embed.heading"
	| "embed.hint"
	| "delete.btn"
	| "toast.saved"
	| "toast.preset"
	| "toast.deleted"
	| "toast.invalid"
	| "guide.step1"
	| "guide.step2"
	| "guide.step3";

const EN: Record<PageBuilderLiteMsgKey, string> = {
	title: "Page Builder Lite",
	subtitle: "Zero-permission landing page composer with gradient themes, 375px mobile-safe 1-line embeds & 4 MCP tools.",
	"kpi.pages": "Landing Pages",
	"kpi.sections": "Total Feature Cards",
	"kpi.theme": "Default Engine",
	"form.heading": "Create or Update Landing Page",
	"form.title": "Hero Headline",
	"form.subtitle": "Hero Subheadline",
	"form.ctaLabel": "Primary CTA Button Label",
	"form.ctaUrl": "Primary CTA URL (https://...)",
	"form.theme": "Visual Theme Preset (ocean / emerald / obsidian / ivory)",
	"form.blocks": "Feature Cards (one per line: Title | Description)",
	"form.submit": "Save Landing Page",
	"preset.sales": "+ Load High-Conversion Sales Preset",
	"preset.lead": "+ Load Lead Magnet Preset",
	"table.heading": "Saved Landing Pages",
	"table.colSlug": "Slug",
	"table.colTitle": "Headline",
	"table.colBlocks": "Cards",
	"table.colTheme": "Theme",
	"table.colUpdated": "Updated",
	"table.empty": "No landing pages yet. Create one above or click a 1-click preset.",
	"embed.heading": "1-Line Responsive Embed Snippet (375px Mobile-Safe)",
	"embed.hint": "Paste this snippet into any EmDash page or HTML block to render the full responsive landing page.",
	"delete.btn": "Delete",
	"toast.saved": "Saved landing page \"{title}\" ({count} feature cards).",
	"toast.preset": "Loaded built-in conversion preset \"{title}\".",
	"toast.deleted": "Deleted landing page \"{slug}\".",
	"toast.invalid": "Please provide a Hero Headline and at least 1 valid Feature Card (Title | Description).",
	"guide.step1": "Create a landing page or click a 1-click conversion preset.",
	"guide.step2": "Copy the 1-line embed snippet into any EmDash page.",
	"guide.step3": "Connect AI assistants via the 4 native MCP tools (list_pages, upsert_page, delete_page, get_embed_code).",
};

const ZH_TW: Record<PageBuilderLiteMsgKey, string> = {
	title: "頁面編輯超人 Lite",
	subtitle: "零外部權限輕量著陸頁建置器：精選漸層配色、375px 手機零破版 1 行嵌入與 4 支原生 MCP 工具。",
	"kpi.pages": "已建立頁面",
	"kpi.sections": "特色賣點卡片",
	"kpi.theme": "渲染模式",
	"form.heading": "建立或更新著陸頁",
	"form.title": "Hero 主標題",
	"form.subtitle": "副標題說明",
	"form.ctaLabel": "主行動呼籲按鈕文字 (CTA)",
	"form.ctaUrl": "主按鈕連結網址 (https://...)",
	"form.theme": "視覺配色主題 (ocean / emerald / obsidian / ivory)",
	"form.blocks": "特色賣點卡片（每行一則：標題 | 說明）",
	"form.submit": "儲存著陸頁",
	"preset.sales": "+ 套用高轉換銷售頁範本",
	"preset.lead": "+ 套用名單磁鐵頁範本",
	"table.heading": "已儲存的著陸頁清單",
	"table.colSlug": "網址代稱",
	"table.colTitle": "主標題",
	"table.colBlocks": "卡片數",
	"table.colTheme": "主題",
	"table.colUpdated": "更新時間",
	"table.empty": "尚未建立任何著陸頁，請於上方填寫或一鍵套用內建高轉換範本。",
	"embed.heading": "1 行響應式嵌入代碼（375px 手機零破版）",
	"embed.hint": "複製以下 2 行代碼貼入任一 EmDash 頁面或 HTML 區塊即可直接呈現。",
	"delete.btn": "刪除",
	"toast.saved": "已儲存著陸頁「{title}」（共 {count} 張特色卡片）。",
	"toast.preset": "已載入內建高轉換範本「{title}」。",
	"toast.deleted": "已刪除著陸頁「{slug}」。",
	"toast.invalid": "請填寫主標題，並至少輸入 1 行「標題 | 說明」格式之特色卡片。",
	"guide.step1": "建立第一個著陸頁或一鍵套用高轉換銷售頁範本。",
	"guide.step2": "複製下方 1 行嵌入代碼貼到任一 EmDash 頁面。",
	"guide.step3": "透過 4 支原生 MCP 工具讓 AI 代理自動建立與管理頁面。",
};

const ZH_CN: Record<PageBuilderLiteMsgKey, string> = {
	...ZH_TW,
	title: "页面编辑超人 Lite",
	subtitle: "零外部权限轻量落地页构建器：精选渐变配色、375px 手机零破版 1 行嵌入与 4 支原生 MCP 工具。",
	"kpi.pages": "已创建页面",
	"kpi.sections": "特色卖点卡片",
	"kpi.theme": "渲染模式",
	"form.heading": "创建或更新落地页",
	"form.title": "Hero 主标题",
	"form.subtitle": "副标题说明",
	"form.ctaLabel": "主按钮文字 (CTA)",
	"form.ctaUrl": "主按钮链接 (https://...)",
	"form.theme": "视觉配色主题 (ocean / emerald / obsidian / ivory)",
	"form.blocks": "特色卖点卡片（每行一则：标题 | 说明）",
	"form.submit": "保存落地页",
	"preset.sales": "+ 套用高转化销售页模板",
	"preset.lead": "+ 套用名单磁铁页模板",
	"table.heading": "已保存的落地页清单",
	"table.colSlug": "网址代称",
	"table.colTitle": "主标题",
	"table.colBlocks": "卡片数",
	"table.colTheme": "主题",
	"table.colUpdated": "更新时间",
	"table.empty": "尚未创建任何落地页，请在上方填写或一键套用内置高转化模板。",
	"embed.heading": "1 行响应式嵌入代码（375px 手机零破版）",
	"embed.hint": "复制以下代码贴入任意 EmDash 页面或 HTML 区块即可呈现。",
	"delete.btn": "删除",
	"toast.saved": "已保存落地页「{title}」（共 {count} 张特色卡片）。",
	"toast.preset": "已载入内置高转化模板「{title}」。",
	"toast.deleted": "已删除落地页「{slug}」。",
	"toast.invalid": "请填写主标题，并至少输入 1 行「标题 | 说明」格式卡片。",
	"guide.step1": "创建第一个落地页或一键套用高转化销售页模板。",
	"guide.step2": "复制下方 1 行嵌入代码贴到任意 EmDash 页面。",
	"guide.step3": "通过 4 支原生 MCP 工具让 AI 代理自动创建与管理页面。",
};

const JA: Record<PageBuilderLiteMsgKey, string> = {
	...EN,
	title: "Page Builder Lite",
	subtitle: "ゼロ権限ランディングページ作成ツール：グラデーションテーマ・375pxモバイル対応1行埋め込み・4 MCPツール。",
	"kpi.pages": "作成済みページ",
	"kpi.sections": "特徴カード数",
	"form.heading": "ランディングページを作成・更新",
	"form.title": "ヒーロー見出し",
	"form.subtitle": "サブ見出し",
	"form.ctaLabel": "CTAボタン文字",
	"form.submit": "ページを保存",
	"preset.sales": "+ 販売ページテンプレートを読込",
	"preset.lead": "+ リード獲得テンプレートを読込",
	"table.heading": "保存済みランディングページ",
	"delete.btn": "削除",
};

const KO: Record<PageBuilderLiteMsgKey, string> = {
	...EN,
	title: "Page Builder Lite",
	subtitle: "무권한 랜딩페이지 빌더: 그라데이션 테마, 375px 모바일 대응 1줄 임베드 및 4개 MCP 도구.",
	"kpi.pages": "랜딩페이지 수",
	"kpi.sections": "특징 카드 수",
	"form.heading": "랜딩페이지 생성 또는 수정",
	"form.title": "히어로 제목",
	"form.subtitle": "부제목",
	"form.ctaLabel": "CTA 버튼 문구",
	"form.submit": "페이지 저장",
	"preset.sales": "+ 고전환 판매 템플릿 불러오기",
	"preset.lead": "+ 리드 수집 템플릿 불러오기",
	"table.heading": "저장된 랜딩페이지",
	"delete.btn": "삭제",
};

const ES: Record<PageBuilderLiteMsgKey, string> = {
	...EN,
	title: "Page Builder Lite",
	subtitle: "Constructor de landing pages sin permisos externos: temas degradados, móvil 375px y 4 herramientas MCP.",
	"kpi.pages": "Páginas creadas",
	"kpi.sections": "Tarjetas",
	"form.heading": "Crear o actualizar landing page",
	"form.submit": "Guardar página",
	"preset.sales": "+ Cargar plantilla de ventas",
	"preset.lead": "+ Cargar plantilla de leads",
	"table.heading": "Páginas guardadas",
	"delete.btn": "Eliminar",
};

const FR: Record<PageBuilderLiteMsgKey, string> = {
	...EN,
	title: "Page Builder Lite",
	subtitle: "Créateur de landing pages sans permission externe : thèmes dégradés, mobile 375px et 4 outils MCP.",
	"kpi.pages": "Pages créées",
	"kpi.sections": "Cartes",
	"form.heading": "Créer ou modifier une landing page",
	"form.submit": "Enregistrer la page",
	"preset.sales": "+ Charger modèle vente",
	"preset.lead": "+ Charger modèle leads",
	"table.heading": "Pages enregistrées",
	"delete.btn": "Supprimer",
};

const DE: Record<PageBuilderLiteMsgKey, string> = {
	...EN,
	title: "Page Builder Lite",
	subtitle: "Berechtigungsfreier Landingpage-Builder: Farbverlaufs-Themes, 375px-Mobilansicht & 4 MCP-Tools.",
	"kpi.pages": "Landingpages",
	"kpi.sections": "Feature-Karten",
	"form.heading": "Landingpage erstellen oder bearbeiten",
	"form.submit": "Seite speichern",
	"preset.sales": "+ Verkaufs-Vorlage laden",
	"preset.lead": "+ Lead-Vorlage laden",
	"table.heading": "Gespeicherte Seiten",
	"delete.btn": "Löschen",
};

export const PAGE_BUILDER_LITE_MESSAGES: Record<SupportedUiLocale, Record<PageBuilderLiteMsgKey, string>> = {
	en: EN,
	"zh-TW": ZH_TW,
	"zh-CN": ZH_CN,
	ja: JA,
	ko: KO,
	es: ES,
	fr: FR,
	de: DE,
};
