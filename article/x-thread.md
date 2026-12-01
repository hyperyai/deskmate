# X thread (posts from @spacedevin)

Images: `assets/00-hero-tacos.jpg` on post 1, `assets/01-signed-in.webp` on post 4,
`assets/03-device-approval.jpg` on post 7, `assets/02-image-and-agents.webp` on post 11,
`assets/architecture.png` on post 15.

---

**1/**
Claude can now install any artifact as a real Mac or Windows app.

I wanted to know if it can carry a real app, so I built one: sign-in, teams, ~1,000 models, image generation, subagents, a native macOS sidebar.

One HTML file. No server. No build. No app store. 🧵

**2/**
The UI is the easy part. The hard part of an AI app is the backend: who the user is, who pays, which models, streaming, agents, where chats live.

I used Hypery for all of it. One public client ID. The user's team pays for usage, so the app never holds an API key.

**3/**
Step 0 was not code. It was a Claude Code skill: one Markdown page that teaches the backend.

Endpoints, the team header, device sign-in, the SDK's agent runtime, plus a section of Install as app quirks. Every line tested against the live API.

**4/**
Then a fresh agent that had seen only that skill got an 88-word prompt.

It came back with ~340 working lines: device sign-in, streaming chat, a model picker, light and dark themes, a Dock icon drawn on a canvas.

It installed and signed in on the first try.

**5/**
First surprise: no Install option anywhere.

My Claude Desktop was the Nov 10 build. Install as app shipped Nov 24. Update first.

Second: you can't install from the Code tab's preview pane. Open the artifact in Claude Desktop's own window and install from its menu.

**6/**
The real wall: an artifact can't fetch() other sites, even when installed. No backend works like that.

But an installed app with full access can run processes. So I wrapped curl as a drop-in fetch that returns a real streamed Response. ~40 lines.

**7/**
Sign-in uses the OAuth device flow: the app shows a code, you approve in your browser, the app polls.

No redirect URL, no localhost server, no custom URL scheme. About 15 lines, and it works anywhere.

**8/**
Every user belongs to teams. The app sends one header on every call, and that team pays.

Gotcha: teams on pay-per-use billing always report 0 credits. Showing "0 credits" there is wrong, so the app shows no balance for them.

**9/**
Model picker, take two.

Hypery's model list defaults to 20. Ask for limit=1000 and you get 984.

Then: a native <datalist> works in Chrome and silently does nothing in the installed window. So the app draws its own searchable list.

**10/**
Then I rebuilt it on the Hypery SDK. Its model call takes a custom fetch, so passing the curl-backed fetch was the whole integration.

On top of that: an agent loop where the main agent can start planner, explorer and reviewer helpers in parallel.

**11/**
Images: my first test failed. A text model said it couldn't make images.

Wrong design. Images should be a tool, not a model choice. Now any model calls generate_image, and "make 2 pictures" becomes two parallel image calls.

**12/**
Which model runs which role comes from orchestration skills: small SKILL.md files.

Auto: your model leads, Haiku helpers. "hi" costs 1 call.
Ultra: Sonnet leads, Haiku swarms, Opus reviews. "hi" costs 4.

Picking the skill itself costs nothing.

**13/**
Native feel: vibrancy: 'sidebar' gives the real macOS sidebar material, the traffic lights sit inside it, chats live in IndexedDB.

Best bug: the whole title bar stopped taking clicks. The native drag strip eats them. Keep it at 10px; only empty space drags.

**14/**
Then I treated it like real software. Two code reviews found:

• a refresh-token race that signed you out
• curl output that could hang the app
• a 401 that re-ran a whole agent run, billing twice
• chats surviving sign-out

All fixed, lint clean, CI on every push.

**15/**
Install as app vs Tauri, on the same backend:

Updates: republish vs build, sign, notarize
Reach: people with Claude Desktop vs anyone
Size: 730 lines vs a project

Internal tools and fast iteration: Install as app. Public consumer app: Tauri, for now.

**16/**
Everything is open source: the app, the Claude Code skill, all 22 findings, the CI.

github.com/hyperyai/deskmate

The full write-up, with all the code: https://dev.to/spacedevin/i-built-a-real-mac-app-with-claudes-new-install-as-app-one-html-file-no-server-full-ai-backend-339b
