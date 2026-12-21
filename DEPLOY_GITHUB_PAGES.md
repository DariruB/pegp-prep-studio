# Put Π.Ε.Γ.Π. Prep Studio on GitHub Pages (phone access)

Yes — the app can be hosted for free as a static GitHub Pages site. This repo is already prepared: `.github/workflows/deploy-pages.yml` uploads only the `app/` folder, avoiding the raw bank PDFs, test tooling and other local files. The workflow is the deployment mechanism, so you do not need a custom domain or a server.

## What works on the hosted (static) version

- All 300 theory questions, practice, mock exams, review, English translations
- Writing, listening audio (streams from GitHub Pages; requires internet), speaking recorder/transcript
- The Geography Map Lab and both colour layers
- Service-worker caching of the app, data and map; audio is streamed and not cached offline
- DeepSeek essay/speaking grading — if your phone has internet and you enter your key in Settings. On GitHub Pages the app calls `api.deepseek.com` directly from the browser; the key is stored only in that browser.
- Interactive PWA install on the phone home screen

## What does not run on GitHub Pages

- `server.mjs` is a local Node server and is not used by the Pages workflow.
- The **Settings → Check Ministry for updates** button needs that server. On GitHub Pages it shows a friendly notice instead. The scheduled bank check (and future manual data updates) still cover new editions.
- Progress is stored in each browser profile's local storage — **it does not sync automatically** between the desktop localhost version and the phone or between phone browsers. Use **Settings → Export data** on one device and **Import** on the other.
- Never commit your DeepSeek API key. It is never written into the app files; enter it in Settings on the phone.

## Deploy in 5 minutes

Requirements: a GitHub account. Git is already installed on this computer; VS Code is a convenient terminal. Create the repository as an **empty public repository** (for example `pegp-prep-studio`) and do not add a README/license during creation.

Open the project folder in VS Code and run in the integrated terminal:

```powershell
git init
git add .
git commit -m "Deploy Π.Ε.Γ.Π. Prep Studio"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/pegp-prep-studio.git
git push -u origin main
```

This uploads about 308 MB because the app contains all 50 official listening MP3s, so the first push may take several minutes. Do not use Git LFS for the MP3s: Pages needs the actual files.

Then on GitHub:

1. Open the repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab → **Deploy Π.Ε.Γ.Π. Prep Studio to GitHub Pages** → if it did not run after the push, click **Run workflow**.
4. Wait for the green check. The workflow shows the site URL, normally:
   `https://YOUR-GITHUB-USERNAME.github.io/pegp-prep-studio/`

## Add it to your phone

- Open that URL in **Chrome** (Android) → menu → **Install app / Add to Home screen**.
- On **iPhone** open it in **Safari** → Share → **Add to Home Screen**.
- On first open, allow a few seconds for questions and map data to cache.
- In the phone app open **Settings**, paste your DeepSeek API key if you want AI grading.

## Updating the site later

Push your changes to `main`; GitHub Actions redeploys automatically. After changing app data/code, bump the cache name in `app/sw.js` (for example from `v9` to `v10`) so phones pick up the new version, then refresh/reopen the app.

## Privacy / hosting notes

- A public GitHub repository and its Pages site are visible to anyone with the URL. Your study progress and API key are not in the repository, but the question bank/translation content is.
- The included `.gitignore` excludes `_source/`, `_deps/`, `_tools/`, `.pnpm-store/`, `.vscode/` and the private memo files from the first commit. Keep it.
- GitHub's free Pages limits (soft 100 GB/month bandwidth, 1 GB published site) are ample for personal use.
