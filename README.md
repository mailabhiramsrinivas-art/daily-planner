# Daily Schedule Planner

Two small, self-contained web tools for organising your day:

- **Day Planner** (`day-planner.html`) — lay out your day as a visual board of tasks you can drag, link together, and check off.
- **Activity Tracker** (`activity-tracker.html`) — follow your daily routine block by block and watch your weekly progress fill up.

Open `index.html` to choose a tool.

## Live site

**https://mailabhiramsrinivas-art.github.io/daily-planner/**

## How your data is stored

Everything is saved in your browser's `localStorage` — on your device only. Nothing is sent to a server and there's no sign-up. Because of that:

- Data does **not** sync between devices or browsers.
- Clearing your browser's site data will erase it.

Use the **Backup** button inside each tool to **Export** your data to a JSON file, then **Import** it later or on another device.

## Tech

Plain static HTML / CSS / JavaScript — no build step and no dependencies (the Day Planner loads the PT Serif web font from Google Fonts). Any static host works; this repo is set up for GitHub Pages.
