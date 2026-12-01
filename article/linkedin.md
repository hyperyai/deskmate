# LinkedIn post

Attach `assets/00-hero-tacos.jpg`. Put the dev.to link (https://dev.to/spacedevin/i-built-a-real-mac-app-with-claudes-new-install-as-app-one-html-file-no-server-full-ai-backend-339b) in the first comment, not the post (LinkedIn shows posts with links to fewer people).

---

Last week Anthropic shipped "Install as app": any Claude artifact can become a real Mac or Windows app. I wanted to know whether that's a toy or a new way to ship software, so I built a real app with it in an afternoon.

Deskmate is a native-feeling AI chat app. You sign in, pick which of your teams pays, search ~1,000 models, ask for images in plain language, and let helper agents work in parallel on bigger requests. Chats live in a native macOS sidebar.

It's one HTML file of about 730 lines. No server, no build step, no app store. An update is one republish.

What made it work:

1. A Claude Code skill came before any code. One Markdown page that teaches Claude Code the backend (Hypery: sign-in, teams, billing, models, agents). With it, a fresh agent built a working first version from an 88-word prompt.

2. Getting past the sandbox. Installed artifacts can't call other websites, but with full access they can run programs. A 40-line wrapper turns curl into a normal fetch, and everything else, including the Hypery SDK, runs on it unchanged.

3. Sign-in without redirects. The device flow shows a code, you approve it in your browser, done. No callback URLs.

4. The user's team pays. The app never holds an API key and never touches a card.

5. Images as a tool, not a model choice. My first test failed because a text model "couldn't make images". Giving the agent an image tool fixed it for every model.

6. Treating it like real software. Two code reviews caught bugs no demo would hit: a token-refresh race that signed people out, a retry that billed twice, chat history surviving sign-out. All fixed, with lint and CI.

My take: for internal tools, team utilities and anything you change daily, Install as app plus a real backend is remarkably productive. For a public consumer product, Tauri or Electron still win, since they don't depend on Claude Desktop.

The app, the Claude Code skill and all 22 things I learned are open source: https://github.com/hyperyai/deskmate

The full technical write-up is linked in the comments.

#ClaudeCode #AI #DesktopApps #DeveloperTools #Anthropic
