import type { PluginContext, SandboxedRouteContext } from "emdash/plugin";
import {
	blocks,
	elements,
	type Block,
	type BlockInteraction,
	type MenuElement,
} from "@emdash-cms/blocks/server";

export const SUPPORTED_UI_LOCALES = ["zh-TW", "zh-CN", "en", "ja", "ko", "es", "fr", "de"] as const;
export type SupportedUiLocale = (typeof SUPPORTED_UI_LOCALES)[number];

export const UI_LOCALE_LABELS: Record<SupportedUiLocale, string> = {
	"zh-TW": "繁體中文 (TW)",
	"zh-CN": "简体中文 (CN)",
	en: "English",
	ja: "日本語",
	ko: "한국어",
	es: "Español",
	fr: "Français",
	de: "Deutsch",
};

const VIDEO_GUIDE_LABELS: Record<SupportedUiLocale, string> = {
	"zh-TW": "🎬 觀看教學影片",
	"zh-CN": "🎬 观看教学视频",
	en: "🎬 Video Guide",
	ja: "🎬 動画ガイド",
	ko: "🎬 동영상 가이드",
	es: "🎬 Video guía",
	fr: "🎬 Vidéo guide",
	de: "🎬 Video-Guide",
};

export const DEFAULT_FASTBLOG_VIDEOS_URL = "https://fastblog.cc/videos";

export function getVideoGuideButtonLabel(locale: SupportedUiLocale): string {
	return VIDEO_GUIDE_LABELS[locale] || VIDEO_GUIDE_LABELS.en;
}

export function buildVideoGuideLinkElement(
	locale: SupportedUiLocale,
	videoUrl = DEFAULT_FASTBLOG_VIDEOS_URL,
	customLabel?: string,
) {
	return elements.link(
		customLabel || getVideoGuideButtonLabel(locale),
		{ kind: "external", url: videoUrl || DEFAULT_FASTBLOG_VIDEOS_URL },
		{ appearance: "secondary" },
	);
}

const DEFAULT_GUIDE_KIT_LABELS: Record<
	SupportedUiLocale,
	{
		checklistTitle: string;
		progressLabel: string;
		tourButtonLabel: string;
		replayButtonLabel: string;
		stepBadgePrefix: string;
		prevLabel: string;
		nextLabel: string;
		finishLabel: string;
		closeLabel: string;
		faqTitle: string;
	}
> = {
	"zh-TW": {
		checklistTitle: "🚀 快速開站任務清單",
		progressLabel: "完成進度",
		tourButtonLabel: "✨ 啟動互動導覽",
		replayButtonLabel: "🔁 重播互動導覽",
		stepBadgePrefix: "步驟",
		prevLabel: "← 上一步",
		nextLabel: "下一步 →",
		finishLabel: "✅ 完成導覽",
		closeLabel: "關閉",
		faqTitle: "❓ 常見問題與欄位說明",
	},
	"zh-CN": {
		checklistTitle: "🚀 快速上手任务清单",
		progressLabel: "完成进度",
		tourButtonLabel: "✨ 启动互动导览",
		replayButtonLabel: "🔁 重播互动导览",
		stepBadgePrefix: "步骤",
		prevLabel: "← 上一步",
		nextLabel: "下一步 →",
		finishLabel: "✅ 完成导览",
		closeLabel: "关闭",
		faqTitle: "❓ 常见问题与字段说明",
	},
	en: {
		checklistTitle: "🚀 Quick-Start Checklist",
		progressLabel: "Progress",
		tourButtonLabel: "✨ Start Guided Tour",
		replayButtonLabel: "🔁 Replay Guided Tour",
		stepBadgePrefix: "Step",
		prevLabel: "← Back",
		nextLabel: "Next →",
		finishLabel: "✅ Finish Tour",
		closeLabel: "Close",
		faqTitle: "❓ FAQ & Field Notes",
	},
	ja: {
		checklistTitle: "🚀 クイックスタートチェックリスト",
		progressLabel: "進捗",
		tourButtonLabel: "✨ ガイドツアーを開始",
		replayButtonLabel: "🔁 ツアーを再生",
		stepBadgePrefix: "ステップ",
		prevLabel: "← 戻る",
		nextLabel: "次へ →",
		finishLabel: "✅ 完了",
		closeLabel: "閉じる",
		faqTitle: "❓ よくある質問と項目説明",
	},
	ko: {
		checklistTitle: "🚀 빠른 시작 체크리스트",
		progressLabel: "진행률",
		tourButtonLabel: "✨ 인터랙티브 가이드 시작",
		replayButtonLabel: "🔁 가이드 다시 보기",
		stepBadgePrefix: "단계",
		prevLabel: "← 이전",
		nextLabel: "다음 →",
		finishLabel: "✅ 가이드 완료",
		closeLabel: "닫기",
		faqTitle: "❓ 자주 묻는 질문 및 필드 안내",
	},
	es: {
		checklistTitle: "🚀 Lista de inicio rápido",
		progressLabel: "Progreso",
		tourButtonLabel: "✨ Iniciar recorrido guiado",
		replayButtonLabel: "🔁 Repetir recorrido",
		stepBadgePrefix: "Paso",
		prevLabel: "← Anterior",
		nextLabel: "Siguiente →",
		finishLabel: "✅ Finalizar",
		closeLabel: "Cerrar",
		faqTitle: "❓ Preguntas frecuentes y notas",
	},
	fr: {
		checklistTitle: "🚀 Liste de démarrage rapide",
		progressLabel: "Progression",
		tourButtonLabel: "✨ Démarrer la visite guidée",
		replayButtonLabel: "🔁 Rejouer la visite",
		stepBadgePrefix: "Étape",
		prevLabel: "← Précédent",
		nextLabel: "Suivant →",
		finishLabel: "✅ Terminer",
		closeLabel: "Fermer",
		faqTitle: "❓ FAQ et notes des champs",
	},
	de: {
		checklistTitle: "🚀 Schnellstart-Checkliste",
		progressLabel: "Fortschritt",
		tourButtonLabel: "✨ Geführte Tour starten",
		replayButtonLabel: "🔁 Tour wiederholen",
		stepBadgePrefix: "Schritt",
		prevLabel: "← Zurück",
		nextLabel: "Weiter →",
		finishLabel: "✅ Tour abschließen",
		closeLabel: "Schließen",
		faqTitle: "❓ FAQ & Feldhinweise",
	},
};

export function getDefaultGuideKitLabels(locale: SupportedUiLocale) {
	return DEFAULT_GUIDE_KIT_LABELS[locale] || DEFAULT_GUIDE_KIT_LABELS.en;
}

const KV_UI_LOCALE = "ui:locale";
const KV_GUIDE_STEP = "ui:guide_step";
const KV_GUIDE_CHECKLIST_COLLAPSED = "ui:guide_checklist_collapsed";

export function normalizeSandboxUiLocale(raw?: string | null): SupportedUiLocale {
	const v = String(raw || "").trim().toLowerCase();
	if (!v) return "en";
	if (v === "zh-tw" || v === "zh-hk" || v === "zh-mo" || v.startsWith("zh-hant")) {
		return "zh-TW";
	}
	if (v === "zh-cn" || v === "zh-sg" || v.startsWith("zh-hans") || v === "zh") {
		return "zh-CN";
	}
	if (v.startsWith("ja")) return "ja";
	if (v.startsWith("ko")) return "ko";
	if (v.startsWith("es")) return "es";
	if (v.startsWith("fr")) return "fr";
	if (v.startsWith("de")) return "de";
	return "en";
}

export async function resolveSandboxUiLocale(
	routeCtx: Pick<SandboxedRouteContext, "ui"> | undefined,
	ctx: Pick<PluginContext, "kv">,
): Promise<SupportedUiLocale> {
	const saved = await ctx.kv.get<string>(KV_UI_LOCALE).catch(() => null);
	if (typeof saved === "string" && (SUPPORTED_UI_LOCALES as readonly string[]).includes(saved)) {
		return saved as SupportedUiLocale;
	}
	if (routeCtx?.ui?.locale) {
		return normalizeSandboxUiLocale(routeCtx.ui.locale);
	}
	return "en";
}

export function formatUiTemplate(
	template: string,
	vars?: Record<string, string | number>,
): string {
	if (!vars) return template;
	return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key) => {
		return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : full;
	});
}

export function buildLocaleSwitcherMenu(
	currentLocale: SupportedUiLocale,
	menuPrefix: string,
): MenuElement {
	return elements.menu(
		"set_ui_locale",
		`${menuPrefix}: ${UI_LOCALE_LABELS[currentLocale]}`,
		SUPPORTED_UI_LOCALES.map((loc) => ({
			label: loc === currentLocale ? `✓ ${UI_LOCALE_LABELS[loc]}` : UI_LOCALE_LABELS[loc],
			value: loc,
		})),
		{ style: "secondary" },
	);
}

export interface GuideActionResult {
	handled: boolean;
	localeChangedTo?: SupportedUiLocale;
	guideCompleted?: boolean;
}

export async function handleGuideKitAction(
	interaction: BlockInteraction | Record<string, unknown>,
	ctx: Pick<PluginContext, "kv">,
	totalSteps: number,
): Promise<GuideActionResult> {
	if (!interaction || (interaction as BlockInteraction).type !== "block_action") {
		return { handled: false };
	}
	const actionId = String((interaction as { action_id?: unknown }).action_id || "");
	const val = (interaction as { value?: unknown }).value;

	if (actionId === "set_ui_locale") {
		const next = normalizeSandboxUiLocale(typeof val === "string" ? val : String(val || "en"));
		await ctx.kv.set(KV_UI_LOCALE, next);
		return { handled: true, localeChangedTo: next };
	}
	if (actionId === "guide_start") {
		await ctx.kv.set(KV_GUIDE_STEP, 1);
		return { handled: true };
	}
	if (actionId === "guide_prev") {
		const cur = Number((await ctx.kv.get<number>(KV_GUIDE_STEP)) || 1);
		await ctx.kv.set(KV_GUIDE_STEP, Math.max(1, cur - 1));
		return { handled: true };
	}
	if (actionId === "guide_next") {
		const cur = Number((await ctx.kv.get<number>(KV_GUIDE_STEP)) || 1);
		if (cur >= totalSteps) {
			await ctx.kv.set(KV_GUIDE_STEP, 0);
			return { handled: true, guideCompleted: true };
		}
		await ctx.kv.set(KV_GUIDE_STEP, cur + 1);
		return { handled: true };
	}
	if (actionId === "guide_close") {
		await ctx.kv.set(KV_GUIDE_STEP, 0);
		return { handled: true };
	}
	if (actionId === "guide_toggle_checklist") {
		const collapsed = Boolean(await ctx.kv.get<boolean>(KV_GUIDE_CHECKLIST_COLLAPSED));
		await ctx.kv.set(KV_GUIDE_CHECKLIST_COLLAPSED, !collapsed);
		return { handled: true };
	}
	return { handled: false };
}

export async function loadGuideKitState(ctx: Pick<PluginContext, "kv">): Promise<{
	activeStep: number;
	checklistCollapsed: boolean;
}> {
	const [rawStep, rawCollapsed] = await Promise.all([
		ctx.kv.get<number>(KV_GUIDE_STEP).catch(() => 0),
		ctx.kv.get<boolean>(KV_GUIDE_CHECKLIST_COLLAPSED).catch(() => false),
	]);
	return {
		activeStep: Number.isFinite(Number(rawStep)) ? Math.max(0, Math.floor(Number(rawStep))) : 0,
		checklistCollapsed: Boolean(rawCollapsed),
	};
}

export interface GuideChecklistItem {
	done: boolean;
	label: string;
	detail: string;
}

export interface GuideStepItem {
	title: string;
	description: string;
}

export interface GuideFaqItem {
	q: string;
	a: string;
}

export interface BuildGuideKitOptions {
	activeStep: number;
	checklistCollapsed: boolean;
	checklist: GuideChecklistItem[];
	steps: GuideStepItem[];
	faq: GuideFaqItem[];
	locale?: SupportedUiLocale;
	videoGuideUrl?: string;
	labels: {
		checklistTitle: string;
		progressLabel: string;
		tourButtonLabel: string;
		replayButtonLabel: string;
		stepBadgePrefix: string;
		prevLabel: string;
		nextLabel: string;
		finishLabel: string;
		closeLabel: string;
		faqTitle: string;
	};
}

export function buildGuideKitBlocks(opts: BuildGuideKitOptions): Block[] {
	const out: Block[] = [];
	const totalSteps = opts.steps.length;
	const doneCount = opts.checklist.filter((c) => c.done).length;
	const totalCount = Math.max(1, opts.checklist.length);

	// 1. Active Interactive Walkthrough Banner + Navigation Buttons
	if (opts.activeStep >= 1 && opts.activeStep <= totalSteps) {
		const step = opts.steps[opts.activeStep - 1]!;
		const navElements = [];
		if (opts.activeStep > 1) {
			navElements.push(
				elements.button("guide_prev", opts.labels.prevLabel, { style: "secondary" }),
			);
		}
		navElements.push(
			elements.button(
				"guide_next",
				opts.activeStep < totalSteps ? opts.labels.nextLabel : opts.labels.finishLabel,
				{ style: "primary" },
			),
		);
		navElements.push(
			elements.button("guide_close", opts.labels.closeLabel, { style: "secondary" }),
		);

		out.push(
			blocks.banner({
				blockId: "guide_wizard_banner",
				variant: "default",
				title: `${opts.labels.stepBadgePrefix} ${opts.activeStep}/${totalSteps} — ${step.title}`,
				description: step.description,
			}),
			blocks.actions(navElements, { blockId: "guide_wizard_actions" }),
		);
	}

	// 2. Onboarding Checklist Accordion + Meter Progress
	out.push(
		blocks.accordion({
			blockId: "guide_checklist_accordion",
			label: `${opts.labels.checklistTitle} (${doneCount}/${totalCount})`,
			defaultOpen: !opts.checklistCollapsed,
			blocks: [
				blocks.meter({
					blockId: "guide_checklist_meter",
					label: opts.labels.progressLabel,
					value: doneCount,
					min: 0,
					max: totalCount,
					customValue: `${doneCount} / ${totalCount}`,
				}),
				blocks.fields(
					opts.checklist.map((item) => ({
						label: `${item.done ? "✅" : "⬜"} ${item.label}`,
						value: item.detail,
					})),
					{ blockId: "guide_checklist_fields" },
				),
				blocks.actions(
					[
						elements.button(
							"guide_start",
							opts.activeStep > 0 ? opts.labels.replayButtonLabel : opts.labels.tourButtonLabel,
							{ style: "primary" },
						),
						buildVideoGuideLinkElement(opts.locale || "en", opts.videoGuideUrl || DEFAULT_FASTBLOG_VIDEOS_URL),
					],
					{ blockId: "guide_checklist_actions" },
				),
			],
		}),
	);

	// 3. Collapsible FAQ / Field Explanations
	if (opts.faq.length > 0) {
		out.push(
			blocks.accordion({
				blockId: "guide_faq_accordion",
				label: opts.labels.faqTitle,
				defaultOpen: false,
				blocks: [
					blocks.fields(
						opts.faq.map((f) => ({ label: f.q, value: f.a })),
						{ blockId: "guide_faq_fields" },
					),
				],
			}),
		);
	}

	return out;
}
