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
	getDefaultGuideKitLabels,
	handleGuideKitAction,
	loadGuideKitState,
	resolveSandboxUiLocale,
} from "../../../shared/block-guide-kit.js";
import { BOOKING_LITE_MESSAGES, type BookingLiteMsgKey } from "./i18n-messages.js";

const KV_EVENT_PREFIX = "event:";
const KV_BOOKING_PREFIX = "booking:";

export interface BookingEventLite {
	slug: string;
	title: string;
	description: string;
	durationMinutes: number;
	slots: string[];
	meetingUrl: string;
	customQuestion: string;
	updatedAt: string;
}

export interface BookingRecordLite {
	id: string;
	code: string;
	eventSlug: string;
	eventTitle: string;
	date: string;
	time: string;
	guestName: string;
	guestEmail: string;
	answer: string;
	status: "confirmed" | "cancelled";
	createdAt: string;
}

function makeSlug(raw: string): string {
	const clean = raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
	if (clean) return clean;
	const bytes = new Uint8Array(4);
	crypto.getRandomValues(bytes);
	return `session-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function makeBookingCode(): string {
	const bytes = new Uint8Array(3);
	crypto.getRandomValues(bytes);
	return `BK-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function isSafeHttpUrl(raw: string): boolean {
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}

function parseSlots(raw: unknown): string[] {
	const list = Array.isArray(raw)
		? raw.map((x) => String(x || "").trim())
		: String(raw || "")
				.split(/[,\n]+/)
				.map((x) => x.trim());
	const valid = list.filter((x) => /^\d{2}:\d{2}$/.test(x));
	return valid.length > 0 ? Array.from(new Set(valid)).slice(0, 24) : ["09:00", "10:00", "14:00", "15:30"];
}

async function listEvents(ctx: PluginContext): Promise<BookingEventLite[]> {
	const entries = await ctx.kv.list(KV_EVENT_PREFIX);
	const out: BookingEventLite[] = [];
	for (const e of entries) {
		const v = e.value as BookingEventLite | null;
		if (v && typeof v.slug === "string") out.push(v);
	}
	out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
	return out;
}

async function listBookings(ctx: PluginContext): Promise<BookingRecordLite[]> {
	const entries = await ctx.kv.list(KV_BOOKING_PREFIX);
	const out: BookingRecordLite[] = [];
	for (const e of entries) {
		const v = e.value as BookingRecordLite | null;
		if (v && typeof v.id === "string") out.push(v);
	}
	out.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
	return out;
}

async function getSiteOrigin(ctx: PluginContext): Promise<string> {
	const raw = await ctx.settings.get<string>("siteOrigin").catch(() => "");
	return String(raw || "").trim().replace(/\/+$/, "");
}

async function getHostName(ctx: PluginContext): Promise<string> {
	const raw = await ctx.settings.get<string>("hostName").catch(() => "");
	return String(raw || "").trim() || "Consultant";
}

function buildEmbedCode(origin: string, slug: string): string {
	const base = origin || "https://your-site.com";
	return `<div data-emdash-booking="${slug || "consultation-30m"}"></div>\n<script src="${base}/_emdash/api/plugins/booking-lite/embed-js" defer></script>`;
}

function buildEmbedScript(origin: string): string {
	return `(function(){document.querySelectorAll('[data-emdash-booking]').forEach(function(el){if(el.dataset.ready)return;el.dataset.ready='1';var slug=el.getAttribute('data-emdash-booking')||'';if(!slug)return;var base=${JSON.stringify(origin)};fetch(base+'/_emdash/api/plugins/booking-lite/public-event?slug='+encodeURIComponent(slug)).then(function(r){return r.json()}).then(function(d){var ev=d&&d.event;if(!ev){el.textContent='Booking event not found.';return;}var host=d.hostName||'Consultant';var wrap=document.createElement('section');wrap.style.cssText='box-sizing:border-box;width:100%;max-width:560px;margin:0 auto;padding:22px;border-radius:16px;background:#fff;border:1px solid #e2e8f0;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;box-shadow:0 12px 30px rgba(15,23,42,0.08)';var hdr=document.createElement('div');hdr.innerHTML='<div style="font-size:12px;font-weight:700;color:#64748b;margin-bottom:4px">'+host.replace(/</g,'&lt;')+'</div><h3 style="margin:0 0 6px;font-size:20px;font-weight:800">'+(ev.title||'').replace(/</g,'&lt;')+'</h3><div style="font-size:13px;color:#475569;margin-bottom:14px">⏱ '+(ev.durationMinutes||30)+' min'+(ev.description?' · '+ev.description.replace(/</g,'&lt;'):'')+'</div>';wrap.appendChild(hdr);var form=document.createElement('form');form.style.cssText='display:grid;gap:10px';var today=new Date().toISOString().slice(0,10);var slotOpts=(ev.slots||['09:00','10:00','14:00']).map(function(s){return '<option value="'+s+'">'+s+'</option>'}).join('');form.innerHTML='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label style="font-size:12.5px;font-weight:700">Date *<input name="date" type="date" required min="'+today+'" value="'+today+'" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border:1px solid #cbd5e1;border-radius:8px"/></label><label style="font-size:12.5px;font-weight:700">Time *<select name="time" required style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border:1px solid #cbd5e1;border-radius:8px">'+slotOpts+'</select></label></div><label style="font-size:12.5px;font-weight:700">Name *<input name="name" type="text" required placeholder="Your full name" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border:1px solid #cbd5e1;border-radius:8px"/></label><label style="font-size:12.5px;font-weight:700">Email *<input name="email" type="email" required placeholder="you@example.com" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border:1px solid #cbd5e1;border-radius:8px"/></label>'+(ev.customQuestion?'<label style="font-size:12.5px;font-weight:700">'+ev.customQuestion.replace(/</g,'&lt;')+'<input name="answer" type="text" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border:1px solid #cbd5e1;border-radius:8px"/></label>':'')+'<div data-err style="display:none;color:#dc2626;font-size:12.5px;font-weight:700"></div><button type="submit" style="padding:11px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-weight:800;font-size:14px;cursor:pointer">Confirm Booking</button>';form.addEventListener('submit',function(e){e.preventDefault();var errEl=form.querySelector('[data-err]');errEl.style.display='none';var btn=form.querySelector('button[type=submit]');btn.disabled=true;var fd=new FormData(form);fetch(base+'/_emdash/api/plugins/booking-lite/public-book',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:slug,date:fd.get('date'),time:fd.get('time'),name:fd.get('name'),email:fd.get('email'),answer:fd.get('answer')||''})}).then(function(r){return r.json()}).then(function(res){if(!res||!res.ok){throw new Error((res&&res.error)||'Booking failed');}var b=res.booking;var ics='BEGIN:VCALENDAR\\r\\nVERSION:2.0\\r\\nBEGIN:VEVENT\\r\\nSUMMARY:'+(ev.title||'Booking')+'\\r\\nDTSTART:'+b.date.replace(/-/g,'')+'T'+b.time.replace(/:/g,'')+'00\\r\\nDESCRIPTION:Code '+b.code+(ev.meetingUrl?' | '+ev.meetingUrl:'')+'\\r\\nEND:VEVENT\\r\\nEND:VCALENDAR';var href='data:text/calendar;charset=utf-8,'+encodeURIComponent(ics);wrap.innerHTML='<div style="text-align:center;padding:10px 4px"><div style="font-size:36px">✅</div><h3 style="margin:8px 0 6px">Booking Confirmed!</h3><div style="font-size:13.5px;color:#334155;line-height:1.7"><div><strong>Code:</strong> '+b.code+'</div><div><strong>Slot:</strong> '+b.date+' '+b.time+'</div>'+(ev.meetingUrl?'<div><strong>Meeting:</strong> <a href="'+ev.meetingUrl+'" target="_blank" rel="noopener noreferrer">Join Meeting</a></div>':'')+'</div><div style="margin-top:14px"><a download="'+b.code+'.ics" href="'+href+'" style="display:inline-block;padding:9px 16px;border-radius:8px;background:#0f172a;color:#fff;text-decoration:none;font-weight:700;font-size:13px">📅 Download .ics Calendar</a></div></div>';}).catch(function(err){errEl.textContent=err.message||'Error';errEl.style.display='block';btn.disabled=false;});});wrap.appendChild(form);el.innerHTML='';el.appendChild(wrap);}).catch(function(){el.textContent='Unable to load booking widget.';});});})();`;
}

function buildSamplePreset(): BookingEventLite {
	return {
		slug: "consultation-30m",
		title: "30-Min 1-on-1 Strategy Consultation",
		description: "Quick discovery call to map your goals and next steps.",
		durationMinutes: 30,
		slots: ["09:00", "10:00", "11:00", "14:00", "15:30", "16:30"],
		meetingUrl: "https://meet.google.com/",
		customQuestion: "What would you like to achieve during this call?",
		updatedAt: new Date().toISOString(),
	};
}

const EmptySchema = z.object({});
const SlugSchema = z.object({ slug: z.string().min(1).max(64) });
const UpsertEventSchema = z.object({
	slug: z.string().max(64).optional(),
	title: z.string().min(1).max(120),
	description: z.string().max(300).default(""),
	durationMinutes: z.number().int().min(10).max(240).default(30),
	slots: z.array(z.string()).min(1).max(24).default(["09:00", "10:00", "14:00", "15:30"]),
	meetingUrl: z.string().url().optional().or(z.literal("")),
	customQuestion: z.string().max(160).default(""),
});

async function renderAdmin(
	routeCtx: SandboxedRouteContext,
	ctx: PluginContext,
	toast?: { message: string; type: "success" | "error" | "info" },
): Promise<BlockResponse> {
	const [locale, guideState, events, bookings, origin] = await Promise.all([
		resolveSandboxUiLocale(routeCtx, ctx),
		loadGuideKitState(ctx),
		listEvents(ctx),
		listBookings(ctx),
		getSiteOrigin(ctx),
	]);
	const dict = BOOKING_LITE_MESSAGES[locale] || BOOKING_LITE_MESSAGES.en;
	const t = (key: BookingLiteMsgKey, vars?: Record<string, string | number>) =>
		formatUiTemplate(dict[key] || BOOKING_LITE_MESSAGES.en[key], vars);

	const activeBookings = bookings.filter((b) => b.status === "confirmed");
	const sampleSlug = events[0]?.slug || "consultation-30m";

	const guideBlocks = buildGuideKitBlocks({
		activeStep: guideState.activeStep,
		checklistCollapsed: guideState.checklistCollapsed,
		locale,
		videoGuideUrl: "https://fastblog.cc/videos/20261207bookingtabevents",
		checklist: [
			{ done: events.length > 0, label: t("guide.task1"), detail: `${events.length} event(s)` },
			{ done: Boolean(origin), label: t("guide.task2"), detail: origin || "Set Public Site Origin in Settings" },
			{ done: activeBookings.length > 0, label: t("guide.task3"), detail: `${activeBookings.length} booking(s)` },
		],
		steps: [
			{ title: t("guide.ch1Title"), description: t("guide.ch1Body") },
			{ title: t("guide.ch2Title"), description: t("guide.ch2Body") },
		],
		faq: [
			{
				q: "Does Booking Lite require external network permissions?",
				a: "No. It runs with zero capabilities and zero allowedHosts inside EmDash Sandbox KV.",
			},
			{
				q: "How do I upgrade to Paid Bookings, Google Meet & 8-Locale AI?",
				a: "Explore FastBlog Pro (https://fastblog.cc) for native Paid Bookings, BYOK Google Calendar/Meet two-way sync, 4-tier Emailit reminders, and 1-click 8-locale AI translation.",
			},
		],
		labels: getDefaultGuideKitLabels(locale),
	});

	const eventColumns: TableColumn[] = [
		{ key: "slug", label: t("col.slug") },
		{ key: "title", label: t("col.title") },
		{ key: "duration", label: t("col.duration"), format: "badge" },
		{ key: "hours", label: t("col.hours") },
		{ key: "deleteBtn", label: t("action.delete"), format: "element" },
	];

	const eventRows = events.map((ev) => ({
		id: ev.slug,
		slug: ev.slug,
		title: ev.title,
		duration: `${ev.durationMinutes} min`,
		hours: ev.slots.join(", "),
		deleteBtn: elements.button("delete_event", t("action.delete"), { style: "danger", value: ev.slug }),
	}));

	const bookingColumns: TableColumn[] = [
		{ key: "code", label: t("col.code"), format: "badge" },
		{ key: "slot", label: t("col.slot") },
		{ key: "guest", label: t("col.guest") },
		{ key: "status", label: t("col.status"), format: "badge" },
		{ key: "cancelBtn", label: t("action.cancel"), format: "element" },
	];

	const bookingRows = bookings.slice(0, 50).map((b) => ({
		id: b.id,
		code: b.code,
		slot: `${b.date} ${b.time}`,
		guest: `${b.guestName} (${b.guestEmail})${b.answer ? ` — ${b.answer}` : ""}`,
		status: b.status,
		cancelBtn:
			b.status === "confirmed"
				? elements.button("cancel_booking", t("action.cancel"), { style: "danger", value: b.id })
				: elements.button("noop_cancelled", b.status),
	}));

	const out: Block[] = [
		blocks.header(t("title")),
		blocks.section(t("subtitle"), {
			accessory: buildLocaleSwitcherMenu(locale, "🌐"),
		}),
		blocks.stats([
			{ label: t("kpi.events"), value: events.length },
			{ label: t("kpi.bookings"), value: activeBookings.length },
			{ label: t("kpi.perms"), value: t("kpi.permsVal") },
		]),
		...guideBlocks,
		blocks.header(t("embed.heading")),
		blocks.code({ code: buildEmbedCode(origin, sampleSlug) }),
		blocks.divider(),
		blocks.actions([
			elements.button("load_preset", t("preset.btn"), { style: "primary" }),
		]),
		blocks.header(t("form.heading")),
		blocks.form({
			blockId: "event_form",
			submit: { label: t("form.submit"), actionId: "save_event" },
			fields: [
				elements.textInput("title", t("form.title"), { placeholder: "30-Min Consultation" }),
				elements.textInput("description", t("form.desc"), { placeholder: "1-on-1 discovery call" }),
				elements.textInput("durationMinutes", t("form.duration"), { placeholder: "30" }),
				elements.textInput("slotsText", t("form.hours"), {
					placeholder: "09:00,10:00,14:00,15:30",
				}),
				elements.textInput("meetingUrl", t("form.meetingUrl"), { placeholder: "https://meet.google.com/..." }),
				elements.textInput("customQuestion", t("form.question"), { placeholder: "What is your main goal?" }),
			],
		}),
		blocks.divider(),
		blocks.header(t("events.heading")),
		blocks.table({
			blockId: "events_table",
			columns: eventColumns,
			rows: eventRows,
			pageActionId: "events_page",
			emptyText: t("events.empty"),
		}),
		blocks.divider(),
		blocks.header(t("bookings.heading")),
		blocks.table({
			blockId: "bookings_table",
			columns: bookingColumns,
			rows: bookingRows,
			pageActionId: "bookings_page",
			emptyText: t("bookings.empty"),
		}),
	];

	return toast ? { blocks: out, toast } : { blocks: out };
}

const plugin: SandboxedPlugin = {
	routes: {
		"public-event": pluginRoute({
			methods: ["GET"],
			public: true,
			request: { body: "none" },
			response: "json",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (routeCtx, ctx) => {
				const slug = String(new URL(routeCtx.request.url).searchParams.get("slug") || "").trim();
				if (!slug) return { event: null };
				const event = (await ctx.kv.get<BookingEventLite>(`${KV_EVENT_PREFIX}${slug}`)) || null;
				const hostName = await getHostName(ctx);
				return { event, hostName };
			},
		}),
		"public-book": pluginRoute({
			methods: ["POST"],
			public: true,
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const body = (routeCtx.input || {}) as Record<string, unknown>;
				const slug = String(body.slug || "").trim();
				const date = String(body.date || "").trim();
				const time = String(body.time || "").trim();
				const guestName = String(body.name || "").trim().slice(0, 80);
				const guestEmail = String(body.email || "").trim().toLowerCase().slice(0, 120);
				const answer = String(body.answer || "").trim().slice(0, 300);
				if (!slug || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !guestName || !guestEmail.includes("@")) {
					return { ok: false, error: "Please fill in date, time, name, and a valid email." };
				}
				const event = await ctx.kv.get<BookingEventLite>(`${KV_EVENT_PREFIX}${slug}`);
				if (!event) return { ok: false, error: "Booking event not found." };

				const existing = await listBookings(ctx);
				const clash = existing.find((b) => b.status === "confirmed" && b.eventSlug === slug && b.date === date && b.time === time);
				if (clash) return { ok: false, error: "This slot is already booked. Please choose another time." };

				const code = makeBookingCode();
				const rec: BookingRecordLite = {
					id: `${Date.now()}_${code}`,
					code,
					eventSlug: slug,
					eventTitle: event.title,
					date,
					time,
					guestName,
					guestEmail,
					answer,
					status: "confirmed",
					createdAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_BOOKING_PREFIX}${rec.id}`, rec);
				return { ok: true, booking: rec };
			},
		}),
		"embed-js": pluginRoute({
			methods: ["GET"],
			public: true,
			request: { body: "none" },
			response: "raw",
			cacheControl: "public, max-age=60, s-maxage=60",
			handler: async (routeCtx, ctx) => {
				const origin = (await getSiteOrigin(ctx)) || new URL(routeCtx.request.url).origin;
				return pluginResponse({
					status: 200,
					headers: { "content-type": "application/javascript; charset=utf-8" },
					body: { kind: "text", value: buildEmbedScript(origin) },
				});
			},
		}),
		admin: pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const interaction = (routeCtx.input || {}) as BlockInteraction;
				const guideRes = await handleGuideKitAction(interaction, ctx, 2);
				if (guideRes.handled) return renderAdmin(routeCtx, ctx);

				const locale = await resolveSandboxUiLocale(routeCtx, ctx);
				const dict = BOOKING_LITE_MESSAGES[locale] || BOOKING_LITE_MESSAGES.en;
				const t = (key: BookingLiteMsgKey, vars?: Record<string, string | number>) =>
					formatUiTemplate(dict[key] || BOOKING_LITE_MESSAGES.en[key], vars);

				if (interaction.type === "block_action" && interaction.action_id === "load_preset") {
					const rec = buildSamplePreset();
					await ctx.kv.set(`${KV_EVENT_PREFIX}${rec.slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.preset", { title: rec.title }), type: "success" });
				}

				if (interaction.type === "form_submit" && interaction.action_id === "save_event") {
					const vals = (interaction.values || {}) as Record<string, unknown>;
					const title = String(vals.title || "").trim();
					if (!title) {
						return renderAdmin(routeCtx, ctx, { message: t("toast.invalid"), type: "error" });
					}
					const rawUrl = String(vals.meetingUrl || "").trim();
					const meetingUrl = isSafeHttpUrl(rawUrl) ? rawUrl : "";
					const slug = makeSlug(title);
					const dur = Math.max(10, Math.min(240, Number(vals.durationMinutes || 30) || 30));
					const rec: BookingEventLite = {
						slug,
						title,
						description: String(vals.description || "").trim(),
						durationMinutes: dur,
						slots: parseSlots(vals.slotsText),
						meetingUrl,
						customQuestion: String(vals.customQuestion || "").trim(),
						updatedAt: new Date().toISOString(),
					};
					await ctx.kv.set(`${KV_EVENT_PREFIX}${slug}`, rec);
					return renderAdmin(routeCtx, ctx, { message: t("toast.saved", { title }), type: "success" });
				}

				if (interaction.type === "block_action" && interaction.action_id === "delete_event") {
					const slug = String(interaction.value || "").trim();
					if (slug) {
						await ctx.kv.delete(`${KV_EVENT_PREFIX}${slug}`);
						return renderAdmin(routeCtx, ctx, { message: t("toast.deleted", { slug }), type: "info" });
					}
				}

				if (interaction.type === "block_action" && interaction.action_id === "cancel_booking") {
					const id = String(interaction.value || "").trim();
					if (id) {
						const cur = await ctx.kv.get<BookingRecordLite>(`${KV_BOOKING_PREFIX}${id}`);
						if (cur) {
							await ctx.kv.set(`${KV_BOOKING_PREFIX}${id}`, { ...cur, status: "cancelled" });
							return renderAdmin(routeCtx, ctx, { message: t("toast.cancelled", { code: cur.code }), type: "info" });
						}
					}
				}

				return renderAdmin(routeCtx, ctx);
			},
		}),
		"mcp-list-events": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ events: await listEvents(ctx) }),
		}),
		"mcp-upsert-event": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const parsed = UpsertEventSchema.parse(routeCtx.input || {});
				const slug = makeSlug(parsed.slug || parsed.title);
				const rec: BookingEventLite = {
					slug,
					title: parsed.title,
					description: parsed.description,
					durationMinutes: parsed.durationMinutes,
					slots: parseSlots(parsed.slots),
					meetingUrl: parsed.meetingUrl || "",
					customQuestion: parsed.customQuestion,
					updatedAt: new Date().toISOString(),
				};
				await ctx.kv.set(`${KV_EVENT_PREFIX}${slug}`, rec);
				return { ok: true, event: rec };
			},
		}),
		"mcp-list-bookings": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (_routeCtx, ctx) => ({ bookings: await listBookings(ctx) }),
		}),
		"mcp-get-embed": pluginRoute({
			methods: ["POST"],
			permission: "plugins:manage",
			request: { body: "json" },
			response: "json",
			handler: async (routeCtx, ctx) => {
				const { slug } = SlugSchema.parse(routeCtx.input || {});
				const origin = await getSiteOrigin(ctx);
				return { embedHtml: buildEmbedCode(origin, slug) };
			},
		}),
	},
	mcp: {
		tools: {
			list_events: {
				description: "List all booking event types in Booking Lite.",
				route: "mcp-list-events",
				input: EmptySchema,
			},
			upsert_event: {
				description: "Create or update a 1-on-1 booking event type with daily time slots and meeting URL.",
				route: "mcp-upsert-event",
				input: UpsertEventSchema,
			},
			list_bookings: {
				description: "List all guest appointments recorded in Booking Lite.",
				route: "mcp-list-bookings",
				input: EmptySchema,
			},
			get_embed_code: {
				description: "Get the 1-line responsive HTML booking embed snippet for an event slug.",
				route: "mcp-get-embed",
				input: SlugSchema,
			},
		},
	},
};

export default plugin;
