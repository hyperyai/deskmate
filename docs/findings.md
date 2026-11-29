# Findings: building a real desktop app with Claude's "Install as app"

Everything below was hit while building Deskmate (Nov 28, 2026, Claude Desktop 7.37095 on macOS).
Each item says what happened and what fixed it.

## The platform

| # | Finding | What we did |
|---|---|---|
| 1 | **Install as app needs a current Claude Desktop.** Build 5.1231 (Nov 10) had no install option anywhere; 7.37095 (Nov 24) did. | Update Claude Desktop first. |
| 2 | **The Code tab's artifact pane can't install.** `desktop.install.state()` reads `unavailable` there and in the browser. | Open the artifact in Claude Desktop's own artifact window and use **Install as app** from its menu. |
| 3 | **Artifacts can't `fetch()` other sites** (CSP), installed or not. | With the `full-access` desktop permission, send requests through `curl` via `desktop.childProcess.spawn`, wrapped as a drop-in `fetch` that returns a real streamed `Response` (`curlFetch`, ~40 lines). |
| 4 | **Outside the installed window nothing can load**, so a "Sign in" button there is a dead end. | Detect `desktop` without `childProcess` and show "Install it to sign in" instead. |
| 5 | **Every published version re-asks for full access**, and the installed app shows "This app has a new version — Reload". | Expected; mention it to users. Updates ship by republishing — no packaging, signing or store. |
| 6 | **The native drag strip (`dragHeight`) eats every click inside it.** At 52px, nothing in the title bar worked; CSS `app-region: no-drag` doesn't punch holes in it. | `dragHeight: 10`, and mark only empty spacers `app-region: drag`. |
| 7 | **Native `<datalist>` popups don't render** in the installed window (they do in Chrome). | Draw the model list ourselves. |
| 8 | **`vibrancy: 'sidebar'` works** and gives the real macOS sidebar material; `trafficLightPosition` places the window buttons. | Transparent sidebar over the material, solid content pane. |
| 9 | **`target="_blank"` links open the system browser** — good for OAuth approval and account pages. | Device-code sign-in instead of redirects. |
| 10 | **IndexedDB and localStorage persist** in the installed app. | Chats in the SDK's `indexedDbStore`, prefs in `localStorage`. |
| 11 | Computer use sees an installed artifact app as its own app, but at **read-only tier** (like a browser): screenshots only, no clicks. | Test logic in Chrome and Node; ask a human to click in the real app. |

## Hypery

| # | Finding | What we did |
|---|---|---|
| 12 | Device flow is **off per app** until "Sign in from other devices" is turned on. | Turned it on in the app's Settings. |
| 13 | App names can't contain "Hypery". | Named it Deskmate. |
| 14 | `/api/v1/models` returns **20 models by default**. | `?category=chat&limit=1000` → 984 chat models (same as Dune). |
| 15 | Usage bills the team in `x-hypery-active-organization-id`, else the token's team, else personal. | Team picker; header on every call (same as Nihmbus and Dune). |
| 16 | Teams in `vag_passthrough` mode pay per use on their card; their wallet balance always reads 0. | Show no balance for them. |
| 17 | Image models answer through chat completions with `modalities: ['image','text']`; images arrive in `message.images`. Streaming text calls to an image model return nothing. | A `generate_image` **tool** so any chat model (and every helper) can make images (the PopCraft/Nihmbus pattern). |
| 18 | The SDK's errors carry Hypery's own codes (`UNAUTHENTICATED`), not only `ai_reauth`. | Branch on `err.status` (401 refresh, 402 credits, 429 back off). |

## The SDK (`@hyperyai/sdk@3.2.2`)

| # | Finding |
|---|---|
| 19 | The `agents` entry is dependency-free ESM and loads straight from jsDelivr inside an artifact. |
| 20 | `createHyperyModel` takes a custom `fetch`, so `curlFetch` makes the whole SDK work in the installed app unchanged. |
| 21 | Orchestration skills (SKILL.md, `kind: orchestration`) pick the lead / swarm / advisor models; `chooseOrchestrationSkill` picks the skill per request; helpers get their role's model through `orch.childModel`. Verified offline: Auto → `auto-light` (helpers on Haiku 5.5); Ultra → `ultra-deep-work` (Sonnet 5.5 leads, Opus 5.5 advises at plan and done). |
| 22 | Device-code sign-in isn't in the SDK yet (only the PKCE redirect flow) — worth adding upstream. |
