# Clear Routine

A simple, responsive web app for organizing a daily acne treatment routine.

## Why I built it

I was finding it difficult to organize my daily medicine routine. I needed a simple way to see what I should take, mark medicines as taken, and keep track of my progress. So I built **Clear Routine** for myself.

I plan to keep updating and improving this project in the future.

## Features

- Daily medicine checklist grouped into morning, night, and flexible-time routines.
- Treatment schedules for Zimax, Clindex-B gel, Nizoder shampoo, and Cosmotrain cream.
- Daily progress, streak count, and a week-at-a-glance history.
- Editable treatment start date and reminder times.
- Browser notifications when the app is open and permission is enabled.
- Separate personal profiles on the same device.
- Local data storage and JSON export for backups.
- Responsive layout for desktop and mobile screens.
- Installable, offline-capable web app.

## Medicine schedule defaults

The initial **My routine** profile starts on **December 10, 2026**. Its schedule defaults are based on the notes I was given:

| Medicine | Default schedule |
| --- | --- |
| Zimax 500 mg | Morning, days 1–3 of each 7-day cycle, for 45 days |
| Clindex-B gel | At night for two calendar months |
| Nizoder shampoo | Every other day; leave the foam on for five minutes. Time of day is flexible. |
| Cosmotrain cream | At night, starting after two calendar months |

The start date and reminder times can be changed in **Routine settings**. This app is a personal tracking tool; use the schedule provided by your dermatologist.

## Run locally

This project uses plain HTML, CSS, and JavaScript, so it does not need a package install or build step.

1. Clone or download this repository.
2. Open a terminal in the project folder.
3. Start a local web server:

   ```sh
   python3 -m http.server 8000
   ```

4. Open [http://localhost:8000](http://localhost:8000) in your browser.

Notifications and app installation need a secure context. `localhost` works for local development; a deployed site should use HTTPS.

## Publish with GitHub Pages

The app is static, so it can be hosted with GitHub Pages:

1. Push the project files to a GitHub repository.
2. Open the repository’s **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the branch and folder containing `index.html`, then save.

GitHub Pages will provide a website URL you can share.

## Data and notifications

Routine data is saved in the current browser on the current device. People using the site in separate browsers or devices get separate local data. Profiles let multiple people keep separate tracks in one browser. Data does not sync between devices, and clearing browser storage can remove it, so use **Export my data** to make a backup.

Browser notifications are checked while the app is open. A static website cannot reliably send scheduled reminders after its page has been closed.

## Built with

- HTML
- CSS
- JavaScript
- Browser local storage and service workers

## Project structure

```text
.
├── app.js        # Schedules, profiles, reminders, and tracker interactions
├── index.html    # Page structure and dialogs
├── manifest.json # Installable web app settings
├── styles.css    # Responsive layout and visual styles
└── sw.js         # Offline asset caching
```
