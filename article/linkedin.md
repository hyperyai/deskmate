# LinkedIn post

Attach `assets/00-hero-tacos.jpg`.

---

Claude can now turn any artifact into a real Mac or Windows app. We wanted to know if that's a toy or a way to ship software, so we built one.

Deskmate is a native-feeling AI chat app: sign in with Hypery, pick the team that pays, chat with any of ~1,000 models, generate images, and let helper agents work in parallel. It's one HTML file, about 600 lines. No server, no build step, no app store.

What made it work:
• A one-page Claude Code skill that teaches Hypery as a backend
• A 35-line curlFetch, because installed artifacts can't fetch() other sites but can run curl
• The Hypery SDK's agent loop and orchestration skills (Auto: Haiku helpers; Ultra: Sonnet leads, Opus reviews)

Code, the skill and the 22 things we learned: https://github.com/hyperyai/deskmate
