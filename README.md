# Friends

A simple, **offline-first** friends & contact keeper — installable on your iPhone home screen as a PWA. No accounts, no servers; everything stays in your browser's local storage.

**Live app:** https://diegoiee.github.io/friends-app/

## Features

- Add friends with name, phone, birthday, and notes
- "Keep in touch" cadence — get a **Reach out** badge when it's been too long
- Upcoming **birthday** reminders
- One-tap "Hi 👋" to mark someone contacted today
- Search, and an offline service worker so it works with no signal
- Export / import your list as JSON (your backup)
- Light & dark mode

## Install on iPhone

1. Open the live link in **Safari**.
2. Tap the **Share** button → **Add to Home Screen**.
3. Launch it from the new icon — it runs full-screen like a native app.

## Develop locally

It's plain HTML/CSS/JS — no build step. Serve over HTTP so the service worker works:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Regenerate the app icons (pure stdlib, no deps):

```sh
python3 tools/gen_icons.py
```

## Why a PWA and not a native app?

A true native iOS app (Swift) can only be distributed through the App Store or
TestFlight — not GitHub Pages. A PWA gives an app-like, installable, offline
experience that GitHub Pages *can* host for free. If you later need App Store
distribution, this same UI can be wrapped with Capacitor.

## Tech

Vanilla JS, a web app manifest, and a cache-first service worker. Hosted on
GitHub Pages from the `main` branch.
