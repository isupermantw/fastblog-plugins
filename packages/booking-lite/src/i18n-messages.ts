import type { SupportedUiLocale } from "../../../shared/block-guide-kit.js";

export type BookingLiteMsgKey =
	| "title"
	| "subtitle"
	| "kpi.events"
	| "kpi.bookings"
	| "kpi.perms"
	| "kpi.permsVal"
	| "preset.btn"
	| "form.heading"
	| "form.title"
	| "form.desc"
	| "form.duration"
	| "form.hours"
	| "form.meetingUrl"
	| "form.question"
	| "form.submit"
	| "events.heading"
	| "events.empty"
	| "bookings.heading"
	| "bookings.empty"
	| "embed.heading"
	| "col.slug"
	| "col.title"
	| "col.duration"
	| "col.hours"
	| "col.guest"
	| "col.slot"
	| "col.code"
	| "col.status"
	| "action.delete"
	| "action.cancel"
	| "toast.preset"
	| "toast.saved"
	| "toast.invalid"
	| "toast.deleted"
	| "toast.cancelled"
	| "guide.task1"
	| "guide.task2"
	| "guide.task3"
	| "guide.ch1Title"
	| "guide.ch1Body"
	| "guide.ch2Title"
	| "guide.ch2Body";

const EN: Record<BookingLiteMsgKey, string> = {
	title: "📅 Booking Lite",
	subtitle: "Zero-permission EmDash Sandbox Appointment Scheduler — 1-line 375px mobile-safe embed, .ics download & 4 MCP tools.",
	"kpi.events": "Booking Types",
	"kpi.bookings": "Total Bookings",
	"kpi.perms": "External Network Permissions",
	"kpi.permsVal": "0 (100% Sandboxed)",
	"preset.btn": "✨ Load 30-Min Consultation Preset",
	"form.heading": "➕ Create or Update Booking Event",
	"form.title": "Event Title *",
	"form.desc": "Short Description",
	"form.duration": "Duration (minutes)",
	"form.hours": "Daily Slots (comma-separated, e.g. 09:00,10:00,14:00,15:30)",
	"form.meetingUrl": "Meeting Room URL (optional, https://...)",
	"form.question": "Custom Intake Question (optional)",
	"form.submit": "💾 Save Booking Event",
	"events.heading": "📋 Your Booking Events",
	"events.empty": "No booking events yet. Load the 30-min preset or create one above!",
	"bookings.heading": "👥 Recent Appointments",
	"bookings.empty": "No appointments booked yet. Embed your booking widget on any page to start accepting bookings.",
	"embed.heading": "🔗 1-Line Responsive Embed Snippet",
	"col.slug": "Slug",
	"col.title": "Title",
	"col.duration": "Duration",
	"col.hours": "Slots",
	"col.guest": "Guest",
	"col.slot": "Date & Time",
	"col.code": "Code",
	"col.status": "Status",
	"action.delete": "Delete",
	"action.cancel": "Cancel",
	"toast.preset": "Loaded sample booking event: {title}",
	"toast.saved": "Saved booking event: {title}",
	"toast.invalid": "Please enter a valid event title.",
	"toast.deleted": "Deleted booking event: {slug}",
	"toast.cancelled": "Cancelled booking: {code}",
	"guide.task1": "Create or load your first booking event",
	"guide.task2": "Copy the 1-line embed snippet into any page",
	"guide.task3": "Receive your first visitor appointment",
	"guide.ch1Title": "1. Zero-Permission Scheduling",
	"guide.ch1Body": "Booking Lite stores events and appointments directly inside EmDash KV with zero external network permissions.",
	"guide.ch2Title": "2. 1-Line Mobile-Safe Embed & .ics",
	"guide.ch2Body": "Paste the 1-line snippet on any page; guests pick a date/slot and download an instant .ics calendar file.",
};

export const BOOKING_LITE_MESSAGES: Record<SupportedUiLocale, Record<BookingLiteMsgKey, string>> = {
	en: EN,
	"zh-TW": {
		title: "📅 預約超人精簡版 (Booking Lite)",
		subtitle: "零外部網路權限 EmDash 沙盒預約外掛 — 1 行 375px 行動友善嵌入、即時 .ics 下載與 4 支 MCP 工具。",
		"kpi.events": "預約活動數",
		"kpi.bookings": "累計預約數",
		"kpi.perms": "外部網路權限",
		"kpi.permsVal": "0（100% 沙盒隔離）",
		"preset.btn": "✨ 載入 30 分鐘諮詢範例",
		"form.heading": "➕ 新增或更新預約活動",
		"form.title": "活動名稱 *",
		"form.desc": "簡短說明",
		"form.duration": "時長（分鐘）",
		"form.hours": "每日可約時段（逗號分隔，例：09:00,10:00,14:00,15:30）",
		"form.meetingUrl": "固定會議室網址（選填，https://...）",
		"form.question": "自訂預約提問（選填）",
		"form.submit": "💾 儲存預約活動",
		"events.heading": "📋 預約活動列表",
		"events.empty": "尚未建立預約活動，請點擊上方載入範例或自行新增！",
		"bookings.heading": "👥 最新預約紀錄",
		"bookings.empty": "尚無預約紀錄，複製下方 1 行嵌入碼貼至任意文章或頁面即可開始收單。",
		"embed.heading": "🔗 1 行行動友善嵌入碼",
		"col.slug": "網址代碼",
		"col.title": "活動名稱",
		"col.duration": "時長",
		"col.hours": "時段",
		"col.guest": "預約訪客",
		"col.slot": "預約日期與時間",
		"col.code": "預約編號",
		"col.status": "狀態",
		"action.delete": "刪除",
		"action.cancel": "取消預約",
		"toast.preset": "已載入範例預約活動：{title}",
		"toast.saved": "已儲存預約活動：{title}",
		"toast.invalid": "請輸入有效的活動名稱。",
		"toast.deleted": "已刪除預約活動：{slug}",
		"toast.cancelled": "已取消預約：{code}",
		"guide.task1": "建立或載入第一個預約活動",
		"guide.task2": "複製 1 行嵌入碼貼至任意頁面",
		"guide.task3": "收到第一筆訪客預約紀錄",
		"guide.ch1Title": "1. 零外部網路權限沙盒排程",
		"guide.ch1Body": "Booking Lite 將活動與預約直接儲存在 EmDash KV 中，不要求任何外部連線權限。",
		"guide.ch2Title": "2. 1 行響應式嵌入與 .ics 下載",
		"guide.ch2Body": "貼上 1 行嵌入碼即可於手機與桌機完美顯示，訪客預約完成可立即下載 .ics 行事曆檔。",
	},
	"zh-CN": {
		...EN,
		title: "📅 预约超人精简版 (Booking Lite)",
		subtitle: "零外部网络权限 EmDash 沙盒预约插件 — 1 行移动端友好嵌入、即时 .ics 下载与 4 支 MCP 工具。",
		"kpi.events": "预约活动数",
		"kpi.bookings": "累计预约数",
		"kpi.perms": "外部网络权限",
		"kpi.permsVal": "0（100% 沙盒隔离）",
		"preset.btn": "✨ 加载 30 分钟咨询示例",
		"form.heading": "➕ 新增或更新预约活动",
		"form.submit": "💾 保存预约活动",
		"events.heading": "📋 预约活动列表",
		"bookings.heading": "👥 最新预约记录",
		"embed.heading": "🔗 1 行响应式嵌入代码",
	},
	ja: {
		...EN,
		title: "📅 Booking Lite（予約ライト）",
		subtitle: "外部通信権限ゼロの EmDash サンドボックス予約プラグイン — 1行埋め込み、.ics ダウンロード＆4つの MCP ツール。",
		"kpi.events": "予約メニュー数",
		"kpi.bookings": "累計予約数",
		"preset.btn": "✨ 30分相談サンプルを読み込む",
		"form.submit": "💾 予約メニューを保存",
	},
	ko: {
		...EN,
		title: "📅 Booking Lite (예약 라이트)",
		subtitle: "외부 네트워크 권한 0의 EmDash 샌드박스 예약 플러그인 — 1줄 임베드, .ics 다운로드 및 4개 MCP 도구.",
		"kpi.events": "예약 항목 수",
		"kpi.bookings": "총 예약 수",
		"preset.btn": "✨ 30분 상담 샘플 불러오기",
		"form.submit": "💾 예약 항목 저장",
	},
	es: {
		...EN,
		title: "📅 Booking Lite",
		subtitle: "Plugin sandbox de reservas sin permisos externos para EmDash — inserción en 1 línea, descarga .ics y 4 herramientas MCP.",
		"preset.btn": "✨ Cargar ejemplo de consulta 30 min",
		"form.submit": "💾 Guardar evento de reserva",
	},
	fr: {
		...EN,
		title: "📅 Booking Lite",
		subtitle: "Plugin sandbox de réservation sans permission externe pour EmDash — intégration en 1 ligne, .ics et 4 outils MCP.",
		"preset.btn": "✨ Charger l'exemple consultation 30 min",
		"form.submit": "💾 Enregistrer l'événement",
	},
	de: {
		...EN,
		title: "📅 Booking Lite",
		subtitle: "EmDash Sandbox-Buchungsplugin ohne externe Netzwerk-Berechtigungen — 1-Zeilen-Embed, .ics-Download & 4 MCP-Tools.",
		"preset.btn": "✨ 30-Min.-Beratungsvorlage laden",
		"form.submit": "💾 Buchungstyp speichern",
	},
};
