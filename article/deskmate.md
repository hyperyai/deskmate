---
title: "I built a native Mac AI app in one HTML file with Claude's new Install as app"
published: false
description: "Claude Code wrote it, Claude installed it, and Hypery did sign-in, teams, 1,000 models, images and subagents. No server, no build, no app store. Here's what worked and the 22 things we hit."
tags: claude, ai, javascript, desktop
cover_image: https://raw.githubusercontent.com/hyperyai/deskmate/main/assets/00-hero-tacos.jpg
---

On November 24 Anthropic shipped **Install as app**: any Claude artifact can become a Mac or Windows app with its own window and Dock icon. I wanted to know if that is a toy or a real way to ship software. So I built a real app with it in one afternoon, from Claude Code, using [Hypery](https://hypery.ai) as the entire backend.

The result is **Deskmate**: sign in, pick the team that pays, chat with any of ~1,000 models, generate images, let helper agents work in parallel, and keep your chats in a native macOS sidebar. It is **one HTML file of about 730 lines, CSS and markup included**. No server, no bundler, no code signing, no store review.

![Deskmate generating two taco pictures](https://raw.githubusercontent.com/hyperyai/deskmate/main/assets/00-hero-tacos.jpg)

Code, skill and findings: **[github.com/hyperyai/deskmate](https://github.com/hyperyai/deskmate)**

## The idea: give Claude Code a backend it already understands

The bottleneck for apps like this is not the UI. It is everything behind it: login, billing, model access, agents. So step one was not the app. It was a **one-page Claude Code skill** that explains Hypery as a backend: device-code sign-in, the team header, the model catalog, the wallet, and the [Hypery SDK](https://github.com/hyperyai/hypery-sdk)'s agent runtime.

Then a fresh agent that had seen nothing but that skill got an 88-word prompt:

> Build "Deskmate": a desktop AI chat app as a single file, app/index.html, to publish as a Claude artifact and install with "Install as app". Use Hypery for everything. Sign in with Hypery (device code), streaming chat with a model picker, credits in the header. Draw a Dock icon. Make it look like a polished native Mac app.

Version 1 came back as about 340 working lines. Claude Code published it as an artifact, I clicked **Install as app**, and it signed in on the first try.

![Signed in, first version](https://raw.githubusercontent.com/hyperyai/deskmate/main/assets/01-signed-in.webp)

## Phase 1: what an installed artifact can actually do

Artifacts run in a locked-down sandbox: **`fetch()` to any other site is blocked**, even when installed. That would kill any backend. But an installed app can ask for **full access** through the `desktop` API, which includes `childProcess.spawn`. So the app runs `curl`.

The trick that made everything else easy is wrapping that in a drop-in `fetch`:

```js
// An installed artifact app can't fetch() other sites, but it can run curl.
function curlFetch(url, { method = 'GET', headers = {}, body, signal } = {}) {
  const p = desktop.childProcess.spawn('curl', ['-sSNi', '-X', method, String(url),
    ...Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]),
    ...(body != null ? ['--data-binary', '@-'] : [])]);
  // ...parse the status line and headers, then stream the rest
  // into a ReadableStream and resolve a real Response
}
```

It returns a real, streamed `Response`, so anything written for `fetch` works unchanged, including the SDK.

## Phase 2: sign-in without redirects

Desktop apps and OAuth redirects don't get along. Hypery supports the **device flow**: the app shows a code, you approve it on hypery.ai in your browser, and the app polls for a token. No redirect, no local server, about 15 lines.

![Approving Deskmate on hypery.ai](https://raw.githubusercontent.com/hyperyai/deskmate/main/assets/03-device-approval.jpg)

## Phase 3: the team pays, not the developer

Every Hypery user belongs to teams. Deskmate lists them (`/api/auth/list_memberships`) and sends `x-hypery-active-organization-id` on every call, the same pattern PopCraft, Nihmbus and Dune use. Usage bills that team. The app developer never pays for anyone's tokens and never touches a card.

## Phase 4: rebuild on the SDK, with agents and skills

The first version hand-rolled its streaming. Then we switched to `@hyperyai/sdk`, which is dependency-free ESM and loads straight from jsDelivr:

```js
import { createHyperyModel, runAgentLoop, createAgentRuntime, createOrchestration,
  chooseOrchestrationSkill, parseOrchestrationSkill, indexedDbStore }
  from 'https://cdn.jsdelivr.net/npm/@hyperyai/sdk@3.2.2/dist/agents/index.js/+esm';

const callModel = createHyperyModel({ fetch: curlFetch, gatewayUrl: 'https://hypery.ai',
  token: () => accessToken(), team: () => teamId, model: () => modelId });
```

That one `fetch: curlFetch` line is the whole integration. On top of it you get the SDK's agent loop and **subagents** (planner, explorer, reviewer), driven by **orchestration skills**: small SKILL.md files that pick a model per role.

```markdown
---
name: ultra-deep-work
kind: orchestration
modes: ultra
lead: anthropic/claude-sonnet-5.5
swarm: anthropic/claude-haiku-5.5
advisor: anthropic/claude-opus-5.5
advisor_triggers: plan, done, error
---
Plan first, fan out independent parts to helpers, merge what comes back.
```

Deskmate has an Auto / Ultra / Off switch. In Auto, your chosen model leads and helpers run on Haiku. In Ultra, Sonnet leads, Haiku does the legwork and Opus reviews the plan and the result.

Images are a **tool**, not a model choice: the agent and every helper get `generate_image`, so "make 2 pictures of tacos" on a plain text model becomes two parallel image calls. That's the screenshot at the top.

## Phase 5: making it feel native

The `desktop` API exposes Electron-style window options. `vibrancy: 'sidebar'` gives the real macOS sidebar material, `titleBarStyle: 'hiddenInset'` puts the traffic lights inside it, and the chat history lives there, stored with the SDK's `indexedDbStore`. Your name opens a menu with your Hypery account and Sign out.

## What surprised us (the short list)

The full list of 22 is in [docs/findings.md](https://github.com/hyperyai/deskmate/blob/main/docs/findings.md).

1. **Update Claude Desktop first.** The Nov 10 build has no Install option; the Nov 24 build does.
2. **Install from the artifact's own window**, not the Code tab's preview pane.
3. **`fetch` is blocked; `curl` is not.** Full access plus `curlFetch` is the unlock.
4. **The native drag strip eats clicks.** A 52px `dragHeight` made the whole title bar dead. Keep it at 10px and mark only empty space as draggable.
5. **`<datalist>` popups don't render** in the installed window. Draw your own.
6. **Every republish re-asks for full access**, and the app shows a "new version, Reload" bar. That's also the whole update story: no packaging, no signing.
7. **Hypery's model list defaults to 20.** Ask for `category=chat&limit=1000`.

## Install as app vs. Tauri or Electron

We ship PopCraft and Nihmbus with Tauri on the same Hypery backend, so this was a fair comparison.

| | Install as app | Tauri / Electron |
|---|---|---|
| Ship an update | Republish | Build, sign, notarize, release |
| Distribution | Share a link; the user needs Claude Desktop | Download or store |
| Native access | Files, processes, tray, shortcuts, notifications (with permission) | Everything |
| Network | Through `curl` (full access) | Normal |
| Who can use full access | You and your org; others get a reduced app | Anyone |
| Lines of code | ~730 in one file | A project |

For internal tools, team utilities and fast prototypes, Install as app plus a backend like Hypery is startlingly productive. For a public consumer product, Tauri still wins today.

## Keeping it honest: review, lint, CI

A single file grown by prompts gets messy, so we treated it like any other codebase. Two high-effort code reviews found real bugs a demo would never hit: parallel requests spending a rotating refresh token twice, `curlFetch` hanging on a proxy's status line, chat history surviving sign-out, a background helper's image landing in the wrong reply. A cleanup pass replaced the globals with one `turn` object per reply and moved all auth into one `authFetch` that the SDK shares. All fixed, Biome-lint clean, and a GitHub Actions workflow runs `scripts/check.mjs` (parsing, curl edge cases, single-flight refresh) on every push.

## Try it

- Repo: **[github.com/hyperyai/deskmate](https://github.com/hyperyai/deskmate)**, including the Claude Code skill (`skills/hypery/SKILL.md`), which works for any app, not just this one.
- Get a Hypery client ID at [hypery.ai](https://hypery.ai), drop the skill into `.claude/skills/`, and ask Claude Code for the app you want.
