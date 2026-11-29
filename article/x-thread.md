# X thread (posts from @spacedevin)

Attach `assets/00-hero-tacos.jpg` to post 1, `assets/03-device-approval.jpg` to post 3,
`assets/architecture.png` to post 5.

---

**1/**
Claude can now install any artifact as a real Mac/Windows app.

So we built one: a native AI chat app with sign-in, teams, 1,000 models, image gen and subagents.

One HTML file. No server. No build. No app store. 🧵

**2/**
The trick: give Claude Code a backend it already understands.

We wrote a one-page skill for Hypery. A fresh agent got the skill plus an 88-word prompt and returned a working ~340-line app on the first try.

**3/**
Sign-in uses the OAuth device flow: the app shows a code, you approve it in your browser.

No redirects, no localhost server. About 15 lines.

**4/**
The catch: artifacts can't fetch() other sites, even when installed.

But an installed app with full access can run processes. A 35-line curlFetch wraps curl as a real streamed Response, and the Hypery SDK runs on it unchanged.

**5/**
Then the fun part. The Hypery SDK gives you an agent loop with subagents, driven by orchestration skills:

Auto: your model leads, Haiku helpers
Ultra: Sonnet leads, Haiku swarms, Opus reviews

Images are a tool, so any model can make them.

**6/**
The user picks which of their teams pays. The developer never pays for tokens and never touches a card.

**7/**
Things that bit us:
• Update Claude Desktop (Nov 10 build has no Install option)
• dragHeight eats clicks; keep it at 10px
• <datalist> doesn't render
• Every republish re-asks for full access

All 22 findings in the repo.

**8/**
Code, the Claude Code skill and all 22 findings, MIT:

github.com/hyperyai/deskmate
