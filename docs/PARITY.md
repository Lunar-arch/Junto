# Parity with Hermex (Swift) — audit

Reference: `~/Projects/hermex` at `custom/transcript-parts` (457 Swift files, ~158k lines).
Target: `~/Projects/junto` (Expo SDK 58, RN 0.88).

Status legend: **done** — same behaviour and appearance; **partial** — present but simplified or mock-only; **missing** — not implemented.

## 1. Core screens

| Surface | Status | Notes |
| --- | --- | --- |
| Dot | done | Same GLSL as `DotFaceShader`, WebGL canvas. Gaze, blink, sleep after 120 s, press-scale, gaze only after the finger leaves the circle. |
| Home header | done | Dot band, glass search capsule, avatar. |
| Home list | partial | Utilities, Sessions rows, pin/unread, relative time, pull to refresh. Missing connection status line, active-profile and projects disclosures, scheduled sessions, source badges, row context menus. |
| Bottom bar | done | Single floating capsule: menu, Bots/Sessions, compose. |
| Bots tab | missing | Button switches to an empty state; `Features/Bots` (44 files) is unported. |
| Chat transcript | partial | Bubbles, markdown, reasoning, tool groups, approvals, images, retry, long-press actions, streaming merge. Missing attachments, math, HTML reports, link previews, media players, folding, turn outcomes, queued prompts, clarifications, forks, delegated work, bot screen cards. |
| Composer | partial | Plus, input, model chip, mic chevron, send, workspace/branch/profile row. Missing expand/collapse, attachments, voice notes, dictation, slash and file autocomplete, model/profile/workspace pickers, quotes, recall, send gating. |
| Voice | partial | Black stage, shader orb, transcript, route/speed pills, mute, close. No audio pipeline, live transcript, server notice banner, docked orb, reading focus, errors. |
| Settings | missing | `Features/Settings` (41 files): appearance, accent, fonts, servers, profiles, providers, plugins, notifications, diagnostics, usage, archived sessions. |

## 2. Chat subsystems in Hermex and their RN state

- **Approvals** — card rendering done; no `approval.respond`, queue counts, skip-all, collapse.
- **Clarifications** — missing (`ClarificationRequestCard`, `PendingRequestSurfaces`, `HermesRequestCards`).
- **Tool calls** — grouped rows done; no diffs, expandable logs, live statuses, `ToolCallGroupSummary` sentences.
- **Reasoning** — done collapsed/expanded; no live streaming reveal, summaries, copy.
- **Markdown** — bold/italic/inline code/links/fences; missing headings, lists, tables, math (`SwiftMath`), streaming reveal, code highlighting, diff blocks.
- **Media** — image fade-in via markdown image syntax; missing attachments, lightbox, video, audio, documents, HTML reports.
- **Turn lifecycle** — live deltas, completion append; missing queued prompts, lost turn, outcomes, retry targets, undo, compression banners.
- **Scrolling** — auto-follow; missing scroll-to-bottom button, older-message pagination, fold state.
- **Selection/actions** — long-press Retry/Edit; missing copy, fork, regenerate, selection-to-draft, listen.

## 3. Composer detail (`ChatComposerView`, 1702 lines)

Missing: resting/expanded morph, attachment strip and previews, camera, document thumbnails, voice-note recorder, dictation row, slash autocomplete, file autocomplete, bot mentions, quotes, draft recall, send gate and steer/queue states, context-window indicator, thinking slider, goal controls, model picker sheets, workspace picker, profile picker, git branch picker.

## 4. Voice (`VoiceMode.swift`, 1076 lines)

Missing: `SFSpeechRecognizer`, `AVSpeechSynthesizer`, live `transcribe-stream` WebSocket, upload fallback, route enforcement, server-notice banner, docked-orb layout after 420 characters, transcript mask, reading-focus gaze, mute/speaking phases, playback bar, errors.

## 5. Session list (`Features/SessionList`, 13 files)

Missing: connection status line, avatar/server switcher, active-profile picker, projects disclosure and creation, scheduled sessions, archived, search excerpts, "Needs you" section, context menus (pin, unread, rename, archive, move, delete), source badges, per-row state badges.

## 6. Settings and platform surfaces

Missing entirely: appearance and accent picker, font family, server registry and auth, profiles, providers/API keys, plugins, notifications, diagnostics, usage reports, archived sessions, Tasks, Kanban, Skills, Memory, Insights, Bots, widgets, Live Activity, share extension, push registration, App Intents, deep links beyond `junto://voice`.

## 7. Networking and auth

- REST: sessions list and messages only.
- Gateway: `prompt.submit`, `session.create`, event subscription.
- Missing: Hermex native token flow (`auth/native/token`, refresh), page-token credential, reconnect/backoff, capability gating, session mutate/rename/archive, search, active list, events since, approvals/clarifications, audio, models/profiles/plugins/usage/tasks/kanban.
- No offline cache or multi-server isolation.

## 8. Cross-cutting

Missing: Dynamic Type scaling, VoiceOver labels beyond key controls, Reduce Motion handling, haptics, localization, hardware keyboard, iPad layout, theming beyond system light/dark.

## 9. Ordered backlog

1. Session list context menus and connection status (small, no host contract).
2. Composer expand/collapse plus pickers (medium, mock data).
3. Attachments and uploads (needs `file.attach` contract).
4. Approvals/clarifications interactivity (needs `approval.respond`, `clarify.respond`).
5. Slash/file autocomplete (contract in `commands.catalog`).
6. Settings screen: appearance, accent, server registry (auth needs native token flow).
7. Voice native module and dev build (needs EAS).
8. Widgets, Live Activity, share, push (config-plugin targets).

The visual spine of the three primary screens is in place; everything above is either a missing state, a missing sheet, or a native/contract integration.
