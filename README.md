# Inventory Tracker

Tracks the company's mobile numbers, WhatsApp numbers, Gmail accounts, WATI / Scalebot numbers, devices, and the team members who use them.

The live app runs as a Claude artifact: https://claude.ai/artifact/RZtWy2joubjqzXrjtnWGZK.
This repository holds its source code, its automated checks and its deployment pipeline.

## What's in here

```
src/index.html                 the whole app (HTML + CSS + JavaScript, no build step)
scripts/check.mjs              static checks: script syntax, personal data, secrets, allowed CDNs
scripts/build.mjs              builds dist/ (copies the app and stamps the commit)
scripts/serve.mjs              tiny local web server used by the tests
tests/app.spec.js              Playwright browser tests (desktop + phone)
.github/workflows/ci.yml       CI: runs on every push and pull request
.github/workflows/deploy.yml   CD: deploys to GitHub Pages (switched off for now)
.github/dependabot.yml         weekly dependency updates
```

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm ci                                   # install the tools
npx playwright install chromium          # one-time browser download for tests
npm run ci                               # everything CI runs: check, lint, test, build
node scripts/serve.mjs                   # then open http://127.0.0.1:4173
```

Outside claude.ai there is no shared database, so the app shows "This browser only" and saves to your browser. That is expected until the database work (below) is done.

## The pipeline

Every push and pull request runs **CI** (`.github/workflows/ci.yml`):

| Stage | What it does | Why |
|---|---|---|
| 1. Static checks | Parses every inline script, scans for phone numbers, Gmail addresses and secrets, and checks that scripts load only from allowed CDNs | On 5 Dec 2026 a single missing `;` blanked the whole app. This stage catches that in seconds. It also stops real data and keys from being committed. |
| 2. HTML validation | `html-validate` on `src/index.html` | Catches broken or invalid markup. |
| 3. Browser tests | 9 Playwright tests × 2 devices (desktop, phone): page loads with no JS errors, sidebar, add/search team member, duplicate number rejected, email validation, Public Verify, Data Quality, theme switch, phone tab bar | Proves the main features still work after every change. |
| 4. Build | Produces `dist/` and keeps it as a downloadable artifact for 14 days | The exact files that would be deployed. |

**CD** (`.github/workflows/deploy.yml`) deploys `dist/` to GitHub Pages, but only after CI passes on `main`. It is **switched off** for now.

### Turning deployment on (later, once the app has its own database)

1. GitHub repo → **Settings → Pages** → Source: **GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables** → add `DEPLOY_ENABLED` = `true`.
3. Push to `main` (or run **Deploy** manually from the Actions tab).

### Recommended repo settings

- **Settings → Branches → Add rule** for `main`: require a pull request, and require these status checks: *Static checks*, *Browser tests (desktop + mobile)*, *Build*.
- Keep the repository **private**. The code holds no data, but it describes your internal setup.

## Rules for contributors

- Never commit real data: no CSV or Excel exports, phone numbers or Gmail addresses. `.gitignore` blocks `*.csv` and `*.xlsx`, and the static checks block numbers and emails in the source.
- Run `npm run ci` before opening a pull request.

## Next step: own database

The app currently stores data through Claude's `db` capability (`claude.use('db')`). The plan is to move it to a database you control (for example Supabase or Firebase):

1. Replace the storage layer, `put()`, `remove()`, `log()` and the `onSnapshot` subscriptions near the end of `src/index.html`, with calls to the new database. Everything else reads from the in-memory `D` maps and won't need to change.
2. Add login (Supabase Auth or Firebase Auth) so only your team can read and write.
3. Put the database URL and public key in GitHub **Secrets** and inject them in `scripts/build.mjs`. Never put them in the source.
4. Migrate the data: export from the live app (More → Export Excel per page) and import into the new database.
5. Set `DEPLOY_ENABLED=true`.
