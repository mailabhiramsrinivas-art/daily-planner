# Daily Schedule Planner

Two small web tools for planning your day, with shareable live links:

- **Day Planner** (`day-planner.html`) — a visual board of task "dots" you drag and arrange.
- **Activity Tracker** (`activity-tracker.html`) — a time-block daily checklist.

Open `index.html` to pick a tool. Each one starts **blank**.

## Live site

**https://daily-planner-dea.pages.dev/**

## How it works

- You start on a blank planner and build your day (kept in your browser as you go).
- Click **Save & get link** to store it and get a personal link like `…/s/ab12cd`.
- Reopen that link on any device to keep editing — the browser that created it holds a
  secret edit key — or share it so others can **view** your schedule (read-only).

## Architecture

- **Frontend:** plain static HTML/CSS/JS, no build step. `share.js` adds the sharing layer
  (blank local start, or load a schedule by `?s=<id>` in view/edit mode with debounced sync).
- **Backend:** Cloudflare Pages Functions in `/functions` + a Cloudflare KV namespace
  (`SCHEDULES`). Each schedule stores a public id and a hashed edit key, so only the creator
  can update it while anyone with the link can view.
- Hosted on **Cloudflare Pages** (project `daily-planner`).

## Updating the live site

Edit files, then redeploy (needs `wrangler login` once; the KV binding lives in `wrangler.toml`):

```bash
wrangler pages deploy
```
