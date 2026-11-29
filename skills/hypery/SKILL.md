---
name: hypery
description: Use Hypery (https://hypery.ai) as the backend for an app — sign-in, teams, ~1,000 AI models, image generation, agents with subagents, and credits — with no server of your own, via @hyperyai/sdk. Use when building an app (web page, Claude artifact, "Install as app" desktop app, CLI) that needs login, AI, agents or billing.
---

# Hypery as your app's backend

One public OAuth client ID gives an app everything below. Users sign in with their Hypery account and
their chosen **team pays** for AI usage, so the app needs no server, no API keys and no billing code.

| Need | Use |
|---|---|
| Sign-in | OAuth device flow (`/api/oauth/device_authorization` → poll `/api/oauth/token`) |
| Teams | `GET /api/auth/list_memberships`; send `x-hypery-active-organization-id: <teamId>` on every call |
| Chat, agents, subagents | `@hyperyai/sdk/agents`: `createHyperyModel`, `runAgentLoop`, `createAgentRuntime`, orchestration skills |
| Images | `POST /api/v1/chat/completions` with an image model and `modalities: ['image','text']` |
| Credits | `GET /api/wallet/state` (per team) |
| Models | `GET /api/v1/models?category=chat&limit=1000` (public; the default page is only 20) |

Base URL `https://hypery.ai`. Auth header `Authorization: Bearer <access_token>`.
Full docs: https://hypery.ai/docs · Agent docs: https://github.com/hyperyai/hypery-sdk/blob/main/docs/AGENTS.md

## 0. Client ID (once)

hypery.ai → Your apps → **Create app**. Scopes `read ai:chat ai:models billing:read`, any redirect URL
(e.g. `http://127.0.0.1/callback`); in **Settings** turn on **Sign in from other devices**. Copy the
**Client ID** (public). Never ship the client secret. App names can't contain "Hypery".

## 1. Load the SDK

No build step — the agents entry is plain ESM on jsDelivr:

```js
import { createHyperyModel, createAgentRuntime, runAgentLoop, orchestrationTools, execOrchestrationTool,
  BUILTIN_PROFILES, ORCHESTRATOR_GUIDANCE, parseOrchestrationSkill, chooseOrchestrationSkill,
  createOrchestration, indexedDbStore, isAgentModelError }
  from 'https://cdn.jsdelivr.net/npm/@hyperyai/sdk@3.2.2/dist/agents/index.js/+esm';
```

(In a Claude artifact, pin a version at least two weeks old.) React apps can use the main entry's
hooks and components instead (`HyperyProvider`, `useWallet`, `WorkspaceSwitcher`, …).

## 2. Sign in (device flow — no redirect, works in desktop apps)

```js
const start = await hy('/api/oauth/device_authorization', { form: { client_id: CLIENT_ID, scope: 'read ai:chat ai:models billing:read' } });
// show start.user_code and a link to start.verification_uri_complete (target="_blank")
for (let wait = start.interval;;) {
  await new Promise(r => setTimeout(r, wait * 1000));
  const t = await hy('/api/oauth/token', { form: { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code, client_id: CLIENT_ID } });
  if (t.access_token) { save(t); break; }                      // { access_token, refresh_token, expires_in }
  if (t.error === 'slow_down') wait += 5; else if (t.error !== 'authorization_pending') throw new Error(t.error);
}
```

Refresh: `grant_type=refresh_token`. Sign out: `POST /api/oauth/revoke`. Profile: `GET /api/user/me` →
`{ name, email, image, slug }`; the account page is `https://hypery.ai/settings/<slug>/dashboard`.

## 3. Chat with agents and subagents (SDK)

```js
const callModel = createHyperyModel({ fetch, gatewayUrl: 'https://hypery.ai',
  token: () => accessToken(), team: () => teamId, model: () => modelId });
const helpers = BUILTIN_PROFILES.filter(p => p.readOnly);           // planner, explorer, reviewer
let orch = null;
const runtime = createAgentRuntime({ callModel, profiles: () => helpers,
  childModel: ctx => orch?.childModel(ctx.profile.model) ?? null,     // the skill's model per role
  childTools: () => [imageTool], execChildTool: c => runImageTool(c),
  childSystemPrompt: ctx => ctx.profile.instructions });

// Orchestration skills: SKILL.md text with kind: orchestration, picking a model per role.
const SKILLS = [AUTO_SKILL_MD, ULTRA_SKILL_MD].map(parseOrchestrationSkill);
const skill = mode === 'off' ? null : await chooseOrchestrationSkill(callModel, SKILLS, task, mode);
orch = createOrchestration(callModel, { mode, skill });

const outcome = await runAgentLoop({
  messages: [{ role: 'system', content: `${SYSTEM}\n\n${ORCHESTRATOR_GUIDANCE}\n\n${orch.guidance}` }, ...history],
  tools: [imageTool, ...orchestrationTools(runtime, helpers)],
  callModel: orch.callModel, advise: orch.advise, route: orch.route,
  execTool: c => c.name === 'generate_image' ? runImageTool(c) : execOrchestrationTool(runtime, c),
  drainNotifications: () => runtime.drainParentNotifications(),
  hooks: { onTextDelta: d => render(d) },
});
```

An orchestration skill (same format as Nihmbus's):

```markdown
---
name: auto-light
kind: orchestration
description: Everyday requests. The picked chat model leads; read-only helpers run on a fast model.
modes: auto
swarm: anthropic/claude-haiku-5.5
swarm_effort: low
max_concurrent: 3
---
Do small requests yourself. For several images, call generate_image once per image in the same turn.
```

Errors are `AgentModelError` values: check `err.status` — **401** refresh the token and retry,
**402** the selected team is out of credits (offer the team picker), **429** back off.

## 4. Images — a tool, not a model choice

Give the agent (and its helpers) a `generate_image` tool so any chat model can make pictures:

```js
const imageTool = { readOnly: true, spec: { type: 'function', function: { name: 'generate_image',
  description: 'Create one image and show it to the user. Call several times in one turn for several images.',
  parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] } } } };
const r = await hy('/api/v1/chat/completions', { token, team, json: { model: 'google/gemini-3.1-flash-image',
  stream: false, messages: [{ role: 'user', content: prompt }], modalities: ['image', 'text'] } });
// images: r.choices[0].message.images[].image_url.url (data:image/... URLs)
```

## 5. Teams and credits

`GET /api/auth/list_memberships` → `memberships[].team { id, name, isPersonal }`. Show a picker
(personal team as "Personal") and pass the id as `team` everywhere. `GET /api/wallet/state` (with the team
header) → `{ mode, balance: { current }, lowBalance }`; 100 credits = $1. Teams in `vag_passthrough` mode
pay per use on their card and always read 0 — don't show a balance for them.

## Claude "Install as app" (desktop) specifics

- Artifacts can't `fetch()` other sites. With the `full-access` desktop permission, run requests through
  `curl` with a drop-in fetch that returns a real streamed `Response`, and pass it to the SDK:
  `createHyperyModel({ fetch: curlFetch, … })`. See `curlFetch` in Deskmate's `app/index.html` (~40 lines).
- Publish with `capabilities: { desktop: {} }` and
  `<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>`.
  Outside the installed window show "Install as app" (`desktop.install.request()`), since nothing can load there.
- Native window: `desktop.window.setOptions({ titleBarStyle: 'hiddenInset', vibrancy: 'sidebar', trafficLightPosition, dragHeight: 10 })`.
  Keep `dragHeight` small and mark only empty spacers `app-region: drag` — the native drag strip eats every
  click in it, whatever `no-drag` says.
- Native `<datalist>` popups don't show; draw your own lists. `target="_blank"` links open the system browser.
- Store chats with the SDK's `indexedDbStore()`; small prefs in `localStorage`.
- Every new published version asks for full access again, and the installed app shows a "new version — Reload" bar.
