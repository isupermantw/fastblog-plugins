import {
	pluginResponse,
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
	type TableColumn,
} from "@emdash-cms/blocks/server";
import { z } from "zod";
import {
	buildGuideKitBlocks,
	buildLocaleSwitcherMenu,
	formatUiTemplate,
	handleGuideKitAction,
	loadGuideKitState,
	resolveSandboxUiLocale,
	UI_LOCALE_LABELS,
} from "../../../shared/block-guide-kit.js";
import {
	CONTACT_STATUSES,
	buildSafeCsv,
	createContactLoadToken,
	escapeContactHtml,
	evaluateTurnstileSiteverify,
	scoreContactSpam,
	stripEmailHeaderCrLf,
	validateContactSubmission,
	verifyContactLoadToken,
	type ContactSubmissionStatus,
} from "./contact-core.js";
import {
	CONTACT_SANDBOX_MESSAGES,
	resolvePublicLocale,
	type ContactSandboxMsgKey,
} from "./i18n-messages.js";

const KV_SIGNING_SECRET_KEY = "signing_secret";
const KV_SUB_PREFIX = "sub:";
const KV_SUB_INDEX_KEY = "sub_index";
const MAX_STORED_SUBMISSIONS = 250;

export interface ContactSubmissionRecord {
	id: string;
	formSlug: string;
	status: ContactSubmissionStatus;
	name: string;
	email: string;
	subject: string;
	message: string;
	sourceUrl: string;
	locale: string;
	spamScore: number;
	spamReasons: string[];
	mailStatus: "sent" | "failed" | "skipped_unconfigured" | "skipped_spam";
	mailError?: string;
	autoresponderStatus: "sent" | "failed" | "disabled" | "skipped_spam";
	createdAt: string;
	updatedAt: string;
}

interface PluginSettings {
	emailitApiKey: string;
	fromEmail: string;
	fromName: string;
	notifyEmail: string;
	autoresponderEnabled: boolean;
	turnstileSiteKey: string;
	turnstileSecretKey: string;
	blockedKeywords: string[];
	siteOrigin: string;
}

function randomHex(byteCount: number): string {
	const bytes = new Uint8Array(byteCount);
	crypto.getRandomValues(bytes);
	return Array.from(bytes)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

async function ensureSigningSecret(ctx: PluginContext): Promise<string> {
	const existing = await ctx.kv.get<string>(KV_SIGNING_SECRET_KEY);
	if (typeof existing === "string" && existing.trim().length >= 16) {
		return existing.trim();
	}
	const generated = `cfb_${randomHex(24)}`;
	const cas = await ctx.kv.compareAndSet(KV_SIGNING_SECRET_KEY, null, generated);
	if (cas.applied) return generated;
	const raced = await ctx.kv.get<string>(KV_SIGNING_SECRET_KEY);
	if (typeof raced === "string" && raced.trim().length >= 16) return raced.trim();
	await ctx.kv.set(KV_SIGNING_SECRET_KEY, generated);
	return generated;
}

async function loadSettings(ctx: PluginContext): Promise<PluginSettings> {
	const [
		emailitApiKey,
		fromEmail,
		fromName,
		notifyEmail,
		autoresponderEnabled,
		turnstileSiteKey,
		turnstileSecretKey,
		blockedKeywordsRaw,
		siteOrigin,
	] = await Promise.all([
		ctx.settings.get<string>("emailitApiKey"),
		ctx.settings.get<string>("fromEmail"),
		ctx.settings.get<string>("fromName"),
		ctx.settings.get<string>("notifyEmail"),
		ctx.settings.get<boolean>("autoresponderEnabled"),
		ctx.settings.get<string>("turnstileSiteKey"),
		ctx.settings.get<string>("turnstileSecretKey"),
		ctx.settings.get<string>("blockedKeywords"),
		ctx.settings.get<string>("siteOrigin"),
	]);

	const blockedKeywords = String(blockedKeywordsRaw ?? "casino,crypto giveaway,viagra,seo backlinks")
		.split(/[,\n]+/)
		.map((s) => s.trim())
		.filter(Boolean);

	return {
		emailitApiKey: String(emailitApiKey || "").trim(),
		fromEmail: stripEmailHeaderCrLf(fromEmail || "", 254),
		fromName: stripEmailHeaderCrLf(fromName || "Contact Form", 80),
		notifyEmail: stripEmailHeaderCrLf(notifyEmail || "", 254),
		autoresponderEnabled: autoresponderEnabled !== false,
		turnstileSiteKey: String(turnstileSiteKey || "").trim(),
		turnstileSecretKey: String(turnstileSecretKey || "").trim(),
		blockedKeywords,
		siteOrigin: String(siteOrigin || "").trim().replace(/\/+$/, ""),
	};
}

async function listSubmissions(ctx: PluginContext, limit = 50, statusFilter = "all"): Promise<ContactSubmissionRecord[]> {
	const ids = (await ctx.kv.get<string[]>(KV_SUB_INDEX_KEY)) || [];
	const out: ContactSubmissionRecord[] = [];
	for (const id of ids) {
		if (out.length >= limit) break;
		const row = await ctx.kv.get<ContactSubmissionRecord>(`${KV_SUB_PREFIX}${id}`);
		if (!row) continue;
		if (statusFilter !== "all" && row.status !== statusFilter) continue;
		out.push(row);
	}
	return out;
}

async function saveSubmission(ctx: PluginContext, record: ContactSubmissionRecord): Promise<void> {
	await ctx.kv.set(`${KV_SUB_PREFIX}${record.id}`, record);
	const existing = (await ctx.kv.get<string[]>(KV_SUB_INDEX_KEY)) || [];
	const next = [record.id, ...existing.filter((x) => x !== record.id)].slice(0, MAX_STORED_SUBMISSIONS);
	await ctx.kv.set(KV_SUB_INDEX_KEY, next);
}

async function deleteSubmissionById(ctx: PluginContext, id: string): Promise<boolean> {
	const deleted = await ctx.kv.delete(`${KV_SUB_PREFIX}${id}`);
	const existing = (await ctx.kv.get<string[]>(KV_SUB_INDEX_KEY)) || [];
	await ctx.kv.set(
		KV_SUB_INDEX_KEY,
		existing.filter((x) => x !== id),
	);
	return deleted;
}

async function sendEmailitByok(
	ctx: PluginContext,
	settings: PluginSettings,
	payload: { to: string; subject: string; html: string; replyTo?: string },
): Promise<{ ok: boolean; error?: string }> {
	if (!ctx.http || !settings.emailitApiKey || !settings.fromEmail) {
		return { ok: false, error: "EMAILIT_UNCONFIGURED" };
	}
	const to = stripEmailHeaderCrLf(payload.to, 254);
	if (!to.includes("@")) return { ok: false, error: "INVALID_RECIPIENT" };
	const from = settings.fromName ? `${settings.fromName} <${settings.fromEmail}>` : settings.fromEmail;
	const body: Record<string, unknown> = {
		from,
		to,
		subject: stripEmailHeaderCrLf(payload.subject, 200),
		html: payload.html,
	};
	if (payload.replyTo) body.reply_to = stripEmailHeaderCrLf(payload.replyTo, 254);

	try {
		const res = await ctx.http.fetch("https://api.emailit.com/v2/emails", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${settings.emailitApiKey}`,
				"Content-Type": "application/json",
				Accept: "application/json",
			},
			body: JSON.stringify(body),
		});
		if (!res.ok) {
			const txt = await res.text().catch(() => "");
			return { ok: false, error: `HTTP_${res.status}:${txt.slice(0, 120)}` };
		}
		return { ok: true };
	} catch (err: unknown) {
		return { ok: false, error: String((err as Error)?.message || "EMAILIT_FETCH_ERROR").slice(0, 120) };
	}
}

function buildEmbedScript(): string {
	return `(function(){
function detectLoc(){
  var pm=(location.pathname||'').match(/^\\/(zh-tw|zh-cn|en|ja|ko|es)(?:\\/|$)/i);
  if(pm){var k=pm[1].toLowerCase();return k==='zh-tw'?'zh-TW':k==='zh-cn'?'zh-CN':k;}
  var dl=(document.documentElement.lang||'en').toLowerCase();
  if(dl.indexOf('zh-cn')===0||dl.indexOf('zh-hans')===0) return 'zh-CN';
  if(dl.indexOf('zh')===0) return 'zh-TW';
  if(dl.indexOf('ja')===0) return 'ja';
  if(dl.indexOf('ko')===0) return 'ko';
  if(dl.indexOf('es')===0) return 'es';
  return 'en';
}
function esc(s){return String(s||'').replace(/&/g,'&amp;').split(String.fromCharCode(60)).join('&lt;').split(String.fromCharCode(62)).join('&gt;').replace(/"/g,'&quot;');}
var loc=detectLoc();
document.querySelectorAll('[data-emdash-contact]').forEach(function(host){
  var slug=host.getAttribute('data-emdash-contact')||'default';
  fetch('/_emdash/api/plugins/contact-form-byok/form-config?form='+encodeURIComponent(slug)+'&locale='+encodeURIComponent(loc))
    .then(function(r){return r.json();})
    .then(function(raw){
      var d=(raw&&raw.data)?raw.data:raw;
      if(!d||!d.ok) return;
      var u=d.ui||{};
      host.innerHTML='<form style="max-width:620px;margin:1.5rem 0;padding:1.5rem;border:1px solid #cbd5e1;border-radius:14px;background:#fff;color:#0f172a;font-family:system-ui,sans-serif;">'
        +'<h3 style="margin:0 0 .4rem;font-size:1.3rem;">'+esc(u.headline||'Contact Us')+'</h3>'
        +'<p style="margin:0 0 1rem;font-size:.92rem;color:#475569;">'+esc(u.subheadline||'')+'</p>'
        +'<div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;"><input type="text" name="website_url_hp" tabindex="-1" autocomplete="new-password" value=""/></div>'
        +'<div style="display:grid;gap:.8rem;">'
        +'<label style="display:grid;gap:.3rem;font-size:.88rem;font-weight:600;">'+esc(u.nameLabel||'Name')+' *<input name="name" required placeholder="'+esc(u.namePlaceholder||'')+'" style="padding:.65rem .85rem;border:1px solid #cbd5e1;border-radius:8px;font:inherit;"/></label>'
        +'<label style="display:grid;gap:.3rem;font-size:.88rem;font-weight:600;">'+esc(u.emailLabel||'Email')+' *<input name="email" type="email" required placeholder="'+esc(u.emailPlaceholder||'you@example.com')+'" style="padding:.65rem .85rem;border:1px solid #cbd5e1;border-radius:8px;font:inherit;"/></label>'
        +'<label style="display:grid;gap:.3rem;font-size:.88rem;font-weight:600;">'+esc(u.subjectLabel||'Subject')+' *<input name="subject" required placeholder="'+esc(u.subjectPlaceholder||'')+'" style="padding:.65rem .85rem;border:1px solid #cbd5e1;border-radius:8px;font:inherit;"/></label>'
        +'<label style="display:grid;gap:.3rem;font-size:.88rem;font-weight:600;">'+esc(u.messageLabel||'Message')+' *<textarea name="message" rows="5" required placeholder="'+esc(u.messagePlaceholder||'')+'" style="padding:.65rem .85rem;border:1px solid #cbd5e1;border-radius:8px;font:inherit;"></textarea></label>'
        +'<div class="efb-ts"></div>'
        +'<button type="submit" style="padding:.75rem 1.4rem;border:none;border-radius:9px;background:#4f46e5;color:#fff;font-weight:700;cursor:pointer;">'+esc(u.submitButton||'Send')+'</button>'
        +'<p class="efb-msg" style="margin:0;font-size:.9rem;font-weight:600;"></p>'
        +'</div></form>';
      var formEl=host.querySelector('form');
      var msgEl=host.querySelector('.efb-msg');
      var btnEl=formEl.querySelector('button[type="submit"]');
      var tsToken='';
      if(d.turnstileSiteKey){
        var renderTs=function(){if(window.turnstile){window.turnstile.render(host.querySelector('.efb-ts'),{sitekey:d.turnstileSiteKey,action:'contact',callback:function(t){tsToken=t;}});}};
        if(window.turnstile){renderTs();}else{var s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.defer=true;s.onload=renderTs;document.head.appendChild(s);}
      }
      formEl.addEventListener('submit',function(ev){
        ev.preventDefault();
        if(btnEl) btnEl.disabled=true;
        msgEl.textContent=u.submitting||'Sending...';
        var fd=new FormData(formEl);
        fetch('/_emdash/api/plugins/contact-form-byok/submit',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({formSlug:slug,locale:loc,formToken:d.formToken,name:fd.get('name'),email:fd.get('email'),subject:fd.get('subject'),message:fd.get('message'),website_url_hp:fd.get('website_url_hp'),turnstileToken:tsToken,sourceUrl:location.href})
        }).then(function(r){return r.json().then(function(j){return {ok:r.ok,json:j};});})
        .then(function(res){
          var out=(res.json&&res.json.data)?res.json.data:res.json;
          if(res.ok&&out&&out.ok){
            msgEl.style.color='#059669';
            msgEl.textContent=u.submitSuccess||'Thank you!';
            formEl.reset();
          }else{
            msgEl.style.color='#dc2626';
            msgEl.textContent=(res.json&&res.json.error&&res.json.error.message)||u.errGeneric||'Submission failed.';
          }
        }).catch(function(){msgEl.style.color='#dc2626';msgEl.textContent=u.errGeneric||'Error';})
        .finally(function(){if(btnEl) btnEl.disabled=false;});
      });
    });
});
})();`;
}

async function computeStats(ctx: PluginContext): Promise<{
	total: number;
	unread: number;
	read: number;
	replied: number;
	spam: number;
	archived: number;
}> {
	const all = await listSubmissions(ctx, MAX_STORED_SUBMISSIONS, "all");
	const stats = { total: all.length, unread: 0, read: 0, replied: 0, spam: 0, archived: 0 };
	for (const s of all) {
		if (s.status in stats) {
			stats[s.status as ContactSubmissionStatus]++;
		}
	}
	return stats;
}

async function renderAdminDashboard(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	extra?: { toast?: BlockResponse["toast"]; csvPreview?: string },
): Promise<BlockResponse> {
	const loc = await resolveSandboxUiLocale(routeCtx, ctx);
	const t = (key: ContactSandboxMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(CONTACT_SANDBOX_MESSAGES[loc][key], vars);

	const [settings, stats, submissions, guideState] = await Promise.all([
		loadSettings(ctx),
		computeStats(ctx),
		listSubmissions(ctx, 40, "all"),
		loadGuideKitState(ctx),
	]);

	const origin = settings.siteOrigin || "https://your-site.com";
	const embedSnippet = `<div data-emdash-contact="default"></div>\n<script src="${origin}/_emdash/api/plugins/contact-form-byok/embed-js" defer></script>`;

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		checklist: [
			{ label: t("chk.1"), detail: t("guide.c1.body"), done: Boolean(settings.emailitApiKey && settings.notifyEmail) },
			{ label: t("chk.2"), detail: t("guide.c2.body"), done: Boolean(settings.siteOrigin) },
			{ label: t("chk.3"), detail: t("inbox.empty"), done: stats.total > 0 },
			{ label: t("chk.4"), detail: t("guide.c3.body"), done: Boolean(settings.turnstileSiteKey && settings.turnstileSecretKey) },
		],
		steps: [
			{ title: t("guide.c1.title"), description: t("guide.c1.body") },
			{ title: t("guide.c2.title"), description: t("guide.c2.body") },
			{ title: t("guide.c3.title"), description: t("guide.c3.body") },
			{ title: t("guide.c4.title"), description: t("guide.c4.body") },
		],
		faq: [
			{ q: t("guide.c1.title"), a: t("guide.c1.body") },
			{ q: t("guide.c3.title"), a: t("guide.c3.body") },
		],
		labels: {
			checklistTitle: "Quick Setup Checklist",
			progressLabel: "{done}/{total}",
			tourButtonLabel: "Start Guide",
			replayButtonLabel: "Replay Guide",
			stepBadgePrefix: "Step",
			prevLabel: "Back",
			nextLabel: "Next",
			finishLabel: "Done",
			closeLabel: "Close",
			faqTitle: "FAQ",
		},
	});

	const columns: TableColumn[] = [
		{ key: "sender", label: t("inbox.col.sender") },
		{ key: "subject", label: t("inbox.col.subject") },
		{ key: "status", label: t("inbox.col.status") },
		{ key: "time", label: t("inbox.col.time") },
	];

	const pageBlocks: Block[] = [
		blocks.header(t("app.title")),
		blocks.section(t("app.subtitle"), {
			accessory: buildLocaleSwitcherMenu(loc, "🌐"),
		}),
		...guideBlocks,
		blocks.section(
			`**${t("kpi.total")}:** ${stats.total}  ·  **${t("kpi.unread")}:** ${stats.unread}  ·  **${t("kpi.replied")}:** ${stats.replied}  ·  **${t("kpi.spam")}:** ${stats.spam}`,
		),
		blocks.divider(),
		blocks.header(t("embed.title")),
		blocks.section(t("embed.hint")),
		blocks.section(`\`\`\`html\n${embedSnippet}\n\`\`\``),
		blocks.divider(),
		blocks.header(t("inbox.title")),
		blocks.actions([
			elements.button("refresh", t("inbox.refresh")),
			elements.button("export_csv", t("inbox.exportCsv")),
		]),
	];

	if (extra?.csvPreview) {
		pageBlocks.push(blocks.section(`\`\`\`csv\n${extra.csvPreview.slice(0, 2000)}\n\`\`\``));
	}

	if (submissions.length === 0) {
		pageBlocks.push(blocks.section(t("inbox.empty")));
	} else {
		pageBlocks.push(
			blocks.table({
				blockId: "inbox_table",
				pageActionId: "inbox_page",
				columns,
				rows: submissions.map((s) => ({
					sender: `${s.name} <${s.email}>`,
					subject: s.subject,
					status: `${s.status}${s.mailStatus === "sent" ? " · ✉️" : ""}`,
					time: s.createdAt.slice(0, 16).replace("T", " "),
				})),
			}),
		);
		const latest = submissions[0]!;
		pageBlocks.push(
			blocks.section(
				`**${latest.subject}** — ${latest.name} (${latest.email})\n\n${latest.message.slice(0, 500)}`,
			),
			blocks.actions([
				elements.button(`mark_read:${latest.id}`, t("inbox.markRead")),
				elements.button(`mark_replied:${latest.id}`, t("inbox.markReplied")),
				elements.button(`mark_spam:${latest.id}`, t("inbox.markSpam")),
				elements.button(`delete:${latest.id}`, t("inbox.delete"), { style: "danger" }),
			]),
		);
	}

	return {
		blocks: pageBlocks,
		...(extra?.toast ? { toast: extra.toast } : {}),
	};
}

const ListSubmissionsInputSchema = z.object({
	status: z.enum(["all", "unread", "read", "replied", "spam", "archived"]).optional(),
	limit: z.number().int().min(1).max(100).optional(),
});
const IdInputSchema = z.object({ id: z.string().min(1) });
const UpdateStatusInputSchema = z.object({
	id: z.string().min(1),
	status: z.enum(CONTACT_STATUSES),
});
const EmptyInputSchema = z.object({});

const plugin: SandboxedPlugin = {
	routes: {
		"form-config": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const url = new URL(routeCtx.request.url);
				const slug = String(url.searchParams.get("form") || "default").trim().toLowerCase() || "default";
				const loc = resolvePublicLocale(url.searchParams.get("locale") || "en");
				const dict = CONTACT_SANDBOX_MESSAGES[loc];
				const [settings, secret] = await Promise.all([loadSettings(ctx), ensureSigningSecret(ctx)]);
				const formToken = await createContactLoadToken(slug, secret);
				return {
					ok: true,
					formSlug: slug,
					locale: loc,
					turnstileSiteKey: settings.turnstileSiteKey,
					formToken,
					ui: {
						headline: dict["public.headline"],
						subheadline: dict["public.subheadline"],
						nameLabel: dict["public.nameLabel"],
						namePlaceholder: dict["public.namePlaceholder"],
						emailLabel: dict["public.emailLabel"],
						emailPlaceholder: dict["public.emailPlaceholder"],
						subjectLabel: dict["public.subjectLabel"],
						subjectPlaceholder: dict["public.subjectPlaceholder"],
						messageLabel: dict["public.messageLabel"],
						messagePlaceholder: dict["public.messagePlaceholder"],
						submitButton: dict["public.submitButton"],
						submitting: dict["public.submitting"],
						submitSuccess: dict["public.submitSuccess"],
						errGeneric: dict["public.errGeneric"],
					},
				};
			},
		}),

		"embed-js": pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			response: "raw",
			handler: async () => {
				return pluginResponse({
					status: 200,
					headers: {
						"content-type": "application/javascript; charset=utf-8",
						"cache-control": "public, max-age=3600",
					},
					body: { kind: "text", value: buildEmbedScript() },
				});
			},
		}),

		submit: pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as Record<string, unknown>;
				const formSlug = String(body.formSlug || "default").trim().toLowerCase() || "default";
				const loc = resolvePublicLocale(String(body.locale || "en"));
				const dict = CONTACT_SANDBOX_MESSAGES[loc];
				const [settings, secret] = await Promise.all([loadSettings(ctx), ensureSigningSecret(ctx)]);

				// Layer 1: Accessible Honeypot (silent 200 swallow, 0 Emailit calls)
				if (String(body.website_url_hp || "").trim()) {
					return { ok: true, submissionId: "", silentSpam: true };
				}

				// Layer 2: Stateless HMAC Load Token (< 2.5s bot speed check)
				const rawToken = String(body.formToken || "").trim();
				if (rawToken) {
					const tokCheck = await verifyContactLoadToken(rawToken, formSlug, secret);
					if (!tokCheck.ok && tokCheck.reason === "submitted_too_fast") {
						return { ok: true, submissionId: "", silentSpam: true };
					}
				}

				// Input Validation
				const validation = validateContactSubmission(body);
				if (!validation.ok) {
					throw new Error(
						validation.errors.email === "INVALID_EMAIL"
							? dict["public.errInvalidEmail"]
							: dict["public.errRequired"],
					);
				}
				const norm = validation.normalized;

				// Layer 3: Cloudflare Turnstile 4-assertion verification (when configured)
				if (settings.turnstileSiteKey && settings.turnstileSecretKey && ctx.http) {
					const tsToken = String(body.turnstileToken || "").trim();
					const reqHost = (() => {
						try {
							return new URL(routeCtx.request.url).hostname.toLowerCase();
						} catch {
							return "";
						}
					})();
					const tsRes = await ctx.http.fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							secret: settings.turnstileSecretKey,
							response: tsToken,
						}),
					});
					const tsJson = (await tsRes.json().catch(() => null)) as Record<string, unknown> | null;
					const tsEval = evaluateTurnstileSiteverify(tsJson, { expectedHost: reqHost, expectedAction: "contact" });
					if (!tsEval.ok) {
						throw new Error(dict["public.errBotBlocked"]);
					}
				}

				// Layer 4: Heuristic Spam Scoring & Circuit Breaker
				const spamEval = scoreContactSpam({
					subject: norm.subject,
					message: norm.message,
					blockedKeywords: settings.blockedKeywords,
				});

				const nowIso = new Date().toISOString();
				const submissionId = `csub_${Date.now()}_${randomHex(4)}`;
				const record: ContactSubmissionRecord = {
					id: submissionId,
					formSlug,
					status: spamEval.isSpam ? "spam" : "unread",
					name: norm.name,
					email: norm.email,
					subject: norm.subject,
					message: norm.message,
					sourceUrl: stripEmailHeaderCrLf(body.sourceUrl || "", 400),
					locale: loc,
					spamScore: spamEval.score,
					spamReasons: spamEval.reasons,
					mailStatus: spamEval.isSpam ? "skipped_spam" : "skipped_unconfigured",
					autoresponderStatus: spamEval.isSpam ? "skipped_spam" : "disabled",
					createdAt: nowIso,
					updatedAt: nowIso,
				};

				if (!spamEval.isSpam && settings.emailitApiKey && settings.fromEmail) {
					if (settings.notifyEmail) {
						const adminRes = await sendEmailitByok(ctx, settings, {
							to: settings.notifyEmail,
							subject: `[${settings.fromName}] ${norm.subject}`,
							replyTo: norm.email,
							html: `<div style="font-family:system-ui,sans-serif;max-width:600px;"><h2>${escapeContactHtml(norm.subject)}</h2><p><strong>${escapeContactHtml(norm.name)}</strong> (${escapeContactHtml(norm.email)})</p><div style="padding:12px;background:#f8fafc;border-radius:8px;white-space:pre-wrap;">${escapeContactHtml(norm.message)}</div></div>`,
						});
						record.mailStatus = adminRes.ok ? "sent" : "failed";
						if (!adminRes.ok) record.mailError = adminRes.error;
					}
					if (settings.autoresponderEnabled) {
						const autoRes = await sendEmailitByok(ctx, settings, {
							to: norm.email,
							subject: `Re: ${norm.subject}`,
							replyTo: settings.notifyEmail || undefined,
							html: `<div style="font-family:system-ui,sans-serif;max-width:600px;"><p>${escapeContactHtml(norm.name)},</p><p>${escapeContactHtml(dict["public.submitSuccess"])}</p></div>`,
						});
						record.autoresponderStatus = autoRes.ok ? "sent" : "failed";
					}
				}

				await saveSubmission(ctx, record);
				return { ok: true, submissionId, silentSpam: spamEval.isSpam };
			},
		}),

		admin: pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const interaction = (routeCtx.input ?? { type: "page_load", page: "/contact" }) as BlockInteraction;
				const guideResult = await handleGuideKitAction(interaction, ctx, 4);
				if (guideResult.handled) {
					const toast: BlockResponse["toast"] | undefined = guideResult.localeChangedTo
						? { type: "success", message: `Language: ${UI_LOCALE_LABELS[guideResult.localeChangedTo]}` }
						: undefined;
					return renderAdminDashboard(routeCtx, ctx, { toast });
				}

				const loc = await resolveSandboxUiLocale(routeCtx, ctx);
				const t = (key: ContactSandboxMsgKey) => CONTACT_SANDBOX_MESSAGES[loc][key];

				if (interaction.type === "block_action") {
					const actionId = String(interaction.action_id || "");
					if (actionId === "export_csv") {
						const rows = await listSubmissions(ctx, MAX_STORED_SUBMISSIONS, "all");
						const csv = buildSafeCsv(
							["id", "status", "name", "email", "subject", "message", "locale", "createdAt"],
							rows.map((r) => [r.id, r.status, r.name, r.email, r.subject, r.message, r.locale, r.createdAt]),
						);
						return renderAdminDashboard(routeCtx, ctx, {
							csvPreview: csv,
							toast: { type: "success", message: t("toast.csvReady") },
						});
					}
					if (actionId.startsWith("mark_read:") || actionId.startsWith("mark_replied:") || actionId.startsWith("mark_spam:")) {
						const [verb, id] = actionId.split(":");
						const nextStatus: ContactSubmissionStatus =
							verb === "mark_read" ? "read" : verb === "mark_replied" ? "replied" : "spam";
						const existing = await ctx.kv.get<ContactSubmissionRecord>(`${KV_SUB_PREFIX}${id}`);
						if (existing) {
							existing.status = nextStatus;
							existing.updatedAt = new Date().toISOString();
							await ctx.kv.set(`${KV_SUB_PREFIX}${id}`, existing);
						}
						return renderAdminDashboard(routeCtx, ctx, {
							toast: { type: "success", message: t("toast.updated") },
						});
					}
					if (actionId.startsWith("delete:")) {
						const id = actionId.slice("delete:".length);
						await deleteSubmissionById(ctx, id);
						return renderAdminDashboard(routeCtx, ctx, {
							toast: { type: "success", message: t("toast.deleted") },
						});
					}
				}

				return renderAdminDashboard(routeCtx, ctx);
			},
		}),

		"mcp-list-submissions": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as Record<string, unknown>;
				const status = String(body.status || "all");
				const limit = Math.max(1, Math.min(100, Number(body.limit) || 30));
				return { items: await listSubmissions(ctx, limit, status) };
			},
		}),

		"mcp-get-submission": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as Record<string, unknown>;
				const id = String(body.id || "").trim();
				const row = await ctx.kv.get<ContactSubmissionRecord>(`${KV_SUB_PREFIX}${id}`);
				if (!row) throw new Error(`Submission "${id}" not found`);
				return { submission: row };
			},
		}),

		"mcp-update-status": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as Record<string, unknown>;
				const id = String(body.id || "").trim();
				const status = String(body.status || "").trim() as ContactSubmissionStatus;
				const row = await ctx.kv.get<ContactSubmissionRecord>(`${KV_SUB_PREFIX}${id}`);
				if (!row) throw new Error(`Submission "${id}" not found`);
				row.status = status;
				row.updatedAt = new Date().toISOString();
				await ctx.kv.set(`${KV_SUB_PREFIX}${id}`, row);
				return { ok: true, id, status };
			},
		}),

		"mcp-delete-submission": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input ?? {}) as Record<string, unknown>;
				const id = String(body.id || "").trim();
				const deleted = await deleteSubmissionById(ctx, id);
				return { deleted, id };
			},
		}),

		"mcp-stats": pluginRoute({
			public: false,
			permission: "plugins:manage",
			methods: ["POST"],
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => {
				return { stats: await computeStats(ctx) };
			},
		}),
	},

	mcp: {
		tools: {
			list_submissions: {
				description: "List contact form submissions with optional status filter.",
				route: "mcp-list-submissions",
				input: ListSubmissionsInputSchema,
				destructive: false,
			},
			get_submission: {
				description: "Get full details of a single contact submission by ID.",
				route: "mcp-get-submission",
				input: IdInputSchema,
				destructive: false,
			},
			update_submission_status: {
				description: "Update the status of a contact submission (unread, read, replied, spam, archived).",
				route: "mcp-update-status",
				input: UpdateStatusInputSchema,
				destructive: false,
			},
			delete_submission: {
				description: "Permanently delete a contact submission by ID.",
				route: "mcp-delete-submission",
				input: IdInputSchema,
				destructive: true,
			},
			get_stats: {
				description: "Get aggregated contact inbox statistics (total, unread, replied, spam).",
				route: "mcp-stats",
				input: EmptyInputSchema,
				destructive: false,
			},
		},
	},
};

export default plugin;
