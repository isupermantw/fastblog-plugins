CREATE TABLE IF NOT EXISTS aiovg_tutorial_bindings (
  plugin_id TEXT NOT NULL,
  tab_id TEXT NOT NULL,
  video_id TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (plugin_id, tab_id)
);
CREATE TABLE IF NOT EXISTS aiovg_category_translations (
  category_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (category_id, locale)
);
INSERT OR REPLACE INTO aiovg_videos (
  id, slug, title, description,
  category_id, category_slug, category_name,
  bunny_library_id, bunny_video_id, bunny_collection_id, cdn_hostname,
  thumbnail_url, preview_url, duration_seconds, views, featured,
  status, wp_post_id, published_at, created_at, updated_at,
  provider, publitio_file_id, publitio_folder_id, publitio_embed_url,
  publitio_hls_url, publitio_preview_url, byline_id, chapters_json
) VALUES (
  'pub_8zVcycu0', 'sandbox-countdown-gif', 'Countdown GIF & Evergreen Timer — EmDash Sandbox Tutorial', 'Complete walkthrough of @plugins.fastblog.cc/countdown-gif: zero-permission animated GIF89a email countdown timers, Evergreen 302 deadline redirects, 8-locale Block Kit UI & 4 MCP tools.',
  'cat_2cd994cd-7c4', 'emdash原生外掛', 'Emdash原生外掛',
  'publitio', 'publitio:8zVcycu0', '', '',
  'https://media.publit.io/file/w_300,h_200,c_fill/Video-Channel/sandboxcountdowngif.jpg', '', 63, 0, 0,
  'published', '', '2026-12-04 05:33:42', '2026-12-04 05:33:42', '2026-12-04 05:33:42',
  'publitio', '8zVcycu0', 'Xmqn2i2v', 'https://media.publit.io/file/Video-Channel/sandboxcountdowngif.html',
  '', 'https://media.publit.io/file/Video-Channel/sandboxcountdowngif.html', 'byline_fastblog_team_zhtw', '[{"title":"Countdown GIF & Evergreen Timer — EmDash Sandbox Tutorial","start":0,"end":63}]'
);
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'zh-CN', '倒计时 GIF 与常青计时器 — EmDash 沙盒教程', '@plugins.fastblog.cc/countdown-gif 完整演示：无需权限的 GIF89a 动态邮件倒计时器、常青式 302 截止日期重定向、支持 8 种语言的 Block Kit 界面和 4 个 MCP 工具。', '[{"title":"倒计时 GIF 与常青计时器 — EmDash 沙盒教程","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'zh-CN', 'EmDash 原生插件', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'en', 'Countdown GIF & Evergreen Timer — EmDash Sandbox Tutorial', 'Complete walkthrough of @plugins.fastblog.cc/countdown-gif: zero-permission animated GIF89a email countdown timers, Evergreen 302 deadline redirects, 8-locale Block Kit UI & 4 MCP tools.', '[{"title":"Countdown GIF & Evergreen Timer — EmDash Sandbox Tutorial","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'en', 'EmDash Native Plugin', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'ja', 'カウントダウン GIF とエバーグリーンタイマー — EmDash サンドボックスチュートリアル', '@plugins.fastblog.cc/countdown-gif の完全ガイド：権限不要の GIF89a アニメーションメールカウントダウンタイマー、エバーグリーン 302 締切リダイレクト、8 言語対応の Block Kit UI、4 つの MCP ツール。', '[{"title":"カウントダウン GIF とエバーグリーンタイマー — EmDash サンドボックスチュートリアル","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'ja', 'EmDash ネイティブプラグイン', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'ko', '카운트다운 GIF 및 에버그린 타이머 — EmDash 샌드박스 튜토리얼', '@plugins.fastblog.cc/countdown-gif 전체 안내: 권한이 필요 없는 GIF89a 애니메이션 이메일 카운트다운 타이머, 에버그린 302 마감일 리디렉션, 8개 언어를 지원하는 Block Kit UI 및 4개의 MCP 도구.', '[{"title":"카운트다운 GIF 및 에버그린 타이머 — EmDash 샌드박스 튜토리얼","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'ko', 'EmDash 네이티브 플러그인', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'es', 'GIF de cuenta regresiva y temporizador evergreen — Tutorial del entorno sandbox de EmDash', 'Guía completa de @plugins.fastblog.cc/countdown-gif: temporizadores de cuenta regresiva para correo electrónico con GIF89a animados y sin permisos, redirecciones 302 evergreen para fechas límite, interfaz Block Kit en 8 idiomas y 4 herramientas MCP.', '[{"title":"GIF de cuenta regresiva y temporizador evergreen — Tutorial del entorno sandbox de EmDash","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'es', 'Complemento nativo de EmDash', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'fr', 'GIF de compte à rebours et minuteur evergreen — Tutoriel du bac à sable EmDash', 'Guide complet de @plugins.fastblog.cc/countdown-gif : comptes à rebours animés GIF89a pour e-mails sans aucune autorisation, redirections 302 evergreen pour les échéances, interface Block Kit en 8 langues et 4 outils MCP.', '[{"title":"GIF de compte à rebours et minuteur evergreen — Tutoriel du bac à sable EmDash","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'fr', 'Extension native EmDash', '', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_translations (video_id, locale, title, description, chapters_json, updated_at) VALUES ('pub_8zVcycu0', 'de', 'Countdown-GIF und Evergreen-Timer — EmDash-Sandbox-Tutorial', 'Vollständige Anleitung zu @plugins.fastblog.cc/countdown-gif: animierte GIF89a-E-Mail-Countdown-Timer ohne Berechtigungen, Evergreen-302-Weiterleitungen für Fristen, Block-Kit-Oberfläche in 8 Sprachen und 4 MCP-Tools.', '[{"title":"Countdown-GIF und Evergreen-Timer — EmDash-Sandbox-Tutorial","start":0,"end":63}]', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_category_translations (category_id, locale, name, description, updated_at) VALUES ('cat_2cd994cd-7c4', 'de', 'EmDash-native Erweiterung', '', '2026-12-04 05:33:42');
UPDATE aiovg_categories SET video_count = (SELECT COUNT(*) FROM aiovg_videos WHERE status = 'published' AND category_slug = aiovg_categories.slug), updated_at = '2026-12-04 05:33:42';
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'en', 'English', 'WEBVTT

00:00:00.000 --> 00:00:13.460
Welcome to Countdown GIF and Evergreen Timer, a zero-permission open-source MIT plugin for EmDash CMS. All timers live privately in plugin KV with zero external network calls.

00:00:13.818 --> 00:00:29.078
Every timer generates an HMAC-SHA256 signed GIF89a image URL and an automatic 302 redirect link that switches from your active offer to your expired page the instant the countdown hits zero.

00:00:29.435 --> 00:00:46.135
Click Start Guided Tour for a 4-step interactive walkthrough, or switch the entire dashboard instantly across 8 languages including English, Traditional Chinese, Japanese, Korean, Spanish, French, and German.

00:00:46.487 --> 00:01:02.547
Here is the live animated GIF89a timer rendered directly from the EmDash Sandbox. It works natively inside Gmail, Apple Mail, and Outlook with zero JavaScript, and includes 4 built-in MCP tools for AI agents.
', 'publitio', 'ZfHcgHjD', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'zh-TW', '繁體中文', 'WEBVTT

00:00:00.000 --> 00:00:13.460
歡迎來到 Countdown GIF 和 Evergreen Timer，這是一個零權限的開源 MIT 插件，適用於 EmDash CMS。所有計時器都私密地存放在插件 KV 中，並且沒有外部網絡調用。

00:00:13.818 --> 00:00:29.078
每個計時器生成一個 HMAC-SHA256 簽名的 GIF89a 圖像 URL 和一個自動 302 重定向鏈接，當倒計時達到零時，鏈接會立即從您的有效優惠切換到過期頁面。

00:00:29.435 --> 00:00:46.135
點擊開始引導遊覽，進行 4 步驟的互動式導覽，或立即在包括英語、繁體中文、日語、韓語、西班牙語、法語和德語在內的 8 種語言之間切換整個儀表板。

00:00:46.487 --> 00:01:02.547
這是直接從 EmDash Sandbox 渲染的實時動畫 GIF89a 計時器。它在 Gmail、Apple Mail 和 Outlook 中原生運行，無需 JavaScript，並包含 4 個內建的 MCP 工具供 AI 代理使用。
', 'publitio', 'zfcffsk7', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'zh-CN', '简体中文', 'WEBVTT

00:00:00.000 --> 00:00:13.460
欢迎使用Countdown GIF和Evergreen Timer，这是一个为EmDash CMS提供的零权限开源MIT插件。所有计时器都私密地存储在插件KV中，没有外部网络调用。

00:00:13.818 --> 00:00:29.078
每个计时器生成一个HMAC-SHA256签名的GIF89a图像URL和一个自动302重定向链接，当倒计时达到零时，它会立即从您的活动优惠切换到过期页面。

00:00:29.435 --> 00:00:46.135
点击开始引导游览，进行4步互动演示，或者立即在包括英语、繁体中文、日语、韩语、西班牙语、法语和德语在内的8种语言之间切换整个仪表板。

00:00:46.487 --> 00:01:02.547
这是直接从EmDash Sandbox渲染的实时动画GIF89a计时器。它在Gmail、Apple Mail和Outlook中原生工作，无需JavaScript，并包含4个内置的MCP工具供AI代理使用。
', 'publitio', 'N2gwBtoi', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'ja', '日本語', 'WEBVTT

00:00:00.000 --> 00:00:13.460
Countdown GIFとEvergreen Timerへようこそ。これは、EmDash CMS用のゼロパーミッションオープンソースMITプラグインです。すべてのタイマーはプラグインKV内にプライベートに保存され、外部ネットワーク呼び出しはありません。

00:00:13.818 --> 00:00:29.078
各タイマーはHMAC-SHA256で署名されたGIF89a画像URLと、カウントダウンがゼロに達した瞬間にアクティブオファーから期限切れページに切り替わる自動302リダイレクトリンクを生成します。

00:00:29.435 --> 00:00:46.135
4ステップのインタラクティブなウォークスルーのために「Start Guided Tour」をクリックするか、英語、繁体字中国語、日本語、韓国語、スペイン語、フランス語、ドイツ語を含む8言語でダッシュボード全体を瞬時に切り替えます。

00:00:46.487 --> 00:01:02.547
こちらは、EmDash Sandboxから直接レンダリングされたライブアニメーションGIF89aタイマーです。これは、Gmail、Apple Mail、Outlook内でネイティブに動作し、JavaScriptは不要で、AIエージェント用の4つの組み込みMCPツールが含まれています。
', 'publitio', '3p0jP3LZ', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'ko', '한국어', 'WEBVTT

00:00:00.000 --> 00:00:13.460
카운트다운 GIF 및 영구 타이머에 오신 것을 환영합니다. 이는 EmDash CMS를 위한 제로 권한 오픈 소스 MIT 플러그인입니다. 모든 타이머는 외부 네트워크 호출 없이 플러그인 KV에 개인적으로 저장됩니다.

00:00:13.818 --> 00:00:29.078
모든 타이머는 HMAC-SHA256 서명된 GIF89a 이미지 URL과 카운트다운이 0에 도달하는 순간 활성 제안에서 만료된 페이지로 전환되는 자동 302 리디렉션 링크를 생성합니다.

00:00:29.435 --> 00:00:46.135
4단계 인터랙티브 투어를 시작하려면 ''Start Guided Tour''를 클릭하거나 영어, 전통 중국어, 일본어, 한국어, 스페인어, 프랑스어, 독일어를 포함한 8개 언어로 대시보드를 즉시 전환하세요.

00:00:46.487 --> 00:01:02.547
여기 EmDash 샌드박스에서 직접 렌더링된 실시간 애니메이션 GIF89a 타이머가 있습니다. 이는 Gmail, Apple Mail 및 Outlook 내에서 JavaScript 없이 기본적으로 작동하며 AI 에이전트를 위한 4개의 내장 MCP 도구를 포함합니다.
', 'publitio', 'cw7MtpGm', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'es', 'Español', 'WEBVTT

00:00:00.000 --> 00:00:13.460
Bienvenido a Countdown GIF y Evergreen Timer, un complemento de código abierto MIT sin permisos para EmDash CMS. Todos los temporizadores viven de forma privada en KV del complemento sin llamadas a redes externas.

00:00:13.818 --> 00:00:29.078
Cada temporizador genera una URL de imagen GIF89a firmada con HMAC-SHA256 y un enlace de redirección automática 302 que cambia de tu oferta activa a tu página expirada en el instante en que la cuenta atrás llega a cero.

00:00:29.435 --> 00:00:46.135
Haz clic en Iniciar Tour Guiado para un recorrido interactivo de 4 pasos, o cambia todo el panel de control instantáneamente a 8 idiomas, incluyendo inglés, chino tradicional, japonés, coreano, español, francés y alemán.

00:00:46.487 --> 00:01:02.547
Aquí está el temporizador GIF89a animado en vivo renderizado directamente desde el Sandbox de EmDash. Funciona de forma nativa dentro de Gmail, Apple Mail y Outlook sin JavaScript, e incluye 4 herramientas MCP integradas para agentes de IA.
', 'publitio', 'B6PD6qpo', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'fr', 'Français', 'WEBVTT

00:00:00.000 --> 00:00:13.460
Bienvenue dans Countdown GIF et Evergreen Timer, un plugin open-source MIT sans autorisation pour EmDash CMS. Tous les minuteries vivent en privé dans le KV du plugin sans appels réseau externes.

00:00:13.818 --> 00:00:29.078
Chaque minuterie génère une URL d''image GIF89a signée HMAC-SHA256 et un lien de redirection automatique 302 qui passe de votre offre active à votre page expirée dès que le compte à rebours atteint zéro.

00:00:29.435 --> 00:00:46.135
Cliquez sur Démarrer la visite guidée pour un parcours interactif en 4 étapes, ou changez instantanément l''ensemble du tableau de bord en 8 langues, y compris l''anglais, le chinois traditionnel, le japonais, le coréen, l''espagnol, le français et l''allemand.

00:00:46.487 --> 00:01:02.547
Voici le minuteur GIF89a animé en direct rendu directement depuis l''EmDash Sandbox. Il fonctionne nativement dans Gmail, Apple Mail et Outlook sans JavaScript, et comprend 4 outils MCP intégrés pour les agents IA.
', 'publitio', 'yPH3We5g', '2026-12-04 05:33:42');
INSERT OR REPLACE INTO aiovg_video_subtitles (video_id, locale, label, vtt_content, remote_provider, remote_track_id, updated_at) VALUES ('pub_8zVcycu0', 'de', 'Deutsch', 'WEBVTT

00:00:00.000 --> 00:00:13.460
Willkommen bei Countdown GIF und Evergreen Timer, einem Open-Source-MIT-Plugin ohne Berechtigungen für EmDash CMS. Alle Timer leben privat im Plugin KV ohne externe Netzwerkaufrufe.

00:00:13.818 --> 00:00:29.078
Jeder Timer generiert eine HMAC-SHA256 signierte GIF89a-Bild-URL und einen automatischen 302-Weiterleitungslink, der sofort von Ihrem aktiven Angebot zu Ihrer abgelaufenen Seite wechselt, sobald der Countdown null erreicht.

00:00:29.435 --> 00:00:46.135
Klicken Sie auf Geführte Tour starten für einen interaktiven 4-Schritte-Walkthrough oder wechseln Sie sofort das gesamte Dashboard in 8 Sprachen, darunter Englisch, Traditionelles Chinesisch, Japanisch, Koreanisch, Spanisch, Französisch und Deutsch.

00:00:46.487 --> 00:01:02.547
Hier ist der live animierte GIF89a-Timer, der direkt aus der EmDash Sandbox gerendert wird. Er funktioniert nativ in Gmail, Apple Mail und Outlook ohne JavaScript und enthält 4 integrierte MCP-Tools für KI-Agenten.
', 'publitio', 'XqN8oaJu', '2026-12-04 05:33:42');