# Focus Forge

> Focus Forge - Prevents your urge

---

## Definition

Focus Forge is a small React application built to interrupt the **dopamine anticipation loop** that drives compulsive scrolling, binge-watching, and gaming. It does not block distracting apps or sites. Instead, it asks for one minute (or however long you choose) of doing nothing before you give in to the urge, giving your dopamine level time to settle so the decision to consume becomes a conscious one instead of a reflex.

---

## Why it exists

Dopamine spikes during the **anticipation** of a reward, not during the reward itself. A cue (boredom, a notification, a stressful moment) triggers a craving, the craving drives a routine (opening YouTube, a game, a feed), and the routine is chased for a reward that is often smaller than the anticipation promised. Because the reward is delivered on a variable schedule, the loop is self-reinforcing and very hard to break through willpower alone.

Sitting with the discomfort for even a short, fixed amount of time lets the anticipation spike pass without being fed. Over time this weakens the automatic link between the cue and the routine, which is the actual mechanism behind "dopamine detox" advice. It's not abstinence, but interrupting the cue-to-routine transition on purpose.

---

## User story

As an Internet user who is bored right now, I feel the pull to watch social media videos or play video games. My anticipation of that reward is at its peak, and if I follow it without resistance I will likely lose hours for very little in return. Focus Forge lets me name the specific addiction I'm about to feed, set a short focus timer, even just one minute, and watch a circular countdown while I do nothing else. By the time the timer ends, the urge has usually faded enough that I can return to what actually matters, having broken the consumption loop instead of feeding it.

---

## Features

- **Focus Timer:** a circular, clockwise progress ring (styled after TickTick) with a digital clock face in the center. Set the focus duration in minutes and seconds, pick the addiction you're resisting from a dropdown, and start, pause, or reset the countdown.
- **Addictions:** a simple list of the things you're trying to resist (social media, video games, YouTube, etc.), stored in your browser's local storage. Add new entries at any time; they immediately become available in the Focus Timer dropdown.
- **Pause Websites (Chrome extension only):** a list of websites that Focus Forge pauses. Opening one of them first shows a friction page with a circular countdown, so you decide on purpose whether to go on. See [Pause Websites](#pause-websites-chrome-extension-only) below.
- **Useful Videos:** a curated list of Non-Sleep Deep Rest (NSDR) videos parsed from `json/videos.json`. Clicking an item expands an accordion with an embedded YouTube player so you can start a genuinely restorative break instead of a doom-scroll.
- **Light / dark theme:** a toggle in the header switches between light and dark mode; the choice is persisted in local storage and respected on reload.
- **Single-page layout:** all sections live on one page and are switched via a two-layered nav bar (groups "Focus" and "Tools", then the pages inside the group), with no routing library involved.

---

## Pause Websites (Chrome extension only)

The page "Pause Websites" is the part of Focus Forge that meets the urge at the moment it happens: before a distracting website opens, Focus Forge asks you to wait. It is listed in the group "Tools" of the navigation, before "Useful Videos", and only appears when the app runs as the Chrome extension. In a normal browser tab (for example with `npm run dev`) it is hidden, because it needs `chrome.storage` and the background service worker, which exist only in an installed extension.

### How to use it

1. Open the extension popup, choose **Tools**, then **Pause Websites**.
2. Type a website, for example `youtube.com`, or click **Add current site**. A scheme, `www.`, port, path and query are removed, so `https://www.YouTube.com/watch?v=1` becomes `youtube.com`. The entry also covers all subdomains, such as `m.youtube.com`.
3. Optionally choose the addiction the website feeds (the list comes from the page "Addictions"). You can change it later in the list.
4. Open the website. Instead of the page you see the friction page: the hostname, the linked addiction, and a circular countdown. **Go back** is always available. **Continue for N minutes** unlocks when the countdown ends.
5. After you continue, the website and its subdomains open without a pause for the chosen time. When the time is over, or when you restart the browser, the pause comes back.

### Settings

| Setting | Options | Default |
|---|---|---|
| Pause is on | on / off | on |
| Wait before continuing | 5, 10, 20, 30 seconds | 5 seconds |
| Site stays open for | 1, 5, 10, 20, 30 minutes | 10 minutes |

Every change is saved immediately. The page also shows, for each website, how often the friction page appeared today and in total, and how many times you went back instead of continuing.

### Where the data is stored

The paused websites, the settings and the counters are stored in `chrome.storage.local`, which belongs to your Chrome profile. It is not synced between devices and is removed when you uninstall the extension. The active "continue" periods are kept in `chrome.storage.session` and disappear when the browser closes. The addresses you open are only compared with your list on your device; they are never stored or sent anywhere, and the statistics contain hostnames and counts only.

### Limits

Pause Websites is a nudge, not a lock. You can switch it off, or disable the extension, at any time. Incognito windows are not covered unless you allow the extension there. After you rebuild the project, reload the extension in `chrome://extensions`, otherwise Chrome keeps the old version and the page may be missing. The full design is described in [`docs/concept/friction-page-concept.md`](docs/concept/friction-page-concept.md).

---

## Tech stack

- [React 19](https://react.dev/) with [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) as the build tool and dev server
- [Tailwind CSS](https://tailwindcss.com/) (v4, via `@tailwindcss/vite`) for styling, with blue as the primary accent color
- Browser `localStorage` for persisting the theme and the addictions list, and `chrome.storage` (extension only) for the paused websites - no backend is required
- [Inter](https://rsms.me/inter/) as the default font, self-hosted via `@fontsource-variable/inter`

---

## Project structure

```
src/
  components/
    FocusTimer/
      FocusTimer.tsx       # timer controls, duration and addiction inputs
      CircularProgress.tsx # circular progress ring (also used by the friction page)
    Addictions/            # addictions list + add form
    PauseWebsites/         # paused websites page (extension only)
      PauseWebsites.tsx    # page: add form, list, settings, counters
      AddSiteForm.tsx      # hostname input, addiction select, "Add current site"
      SiteRow.tsx          # one list row with statistics, addiction select, remove
      PauseSettingsCard.tsx # master switch, wait time, bypass duration
    UsefulVideos/          # useful videos accordion
    Nav.tsx                # two-layered section switcher (groups + pages)
    ThemeToggle.tsx        # light/dark switch
  friction/
    FrictionPage.tsx       # friction page with the countdown and the two actions
    main.tsx               # entry that mounts the friction page
  hooks/
    useLocalStorage.ts     # generic localStorage-backed state
    useChromeStorage.ts    # chrome.storage.local-backed state (extension only)
    useTheme.ts            # persisted theme + <html class="dark"> toggling
    useAddictions.ts       # persisted addictions list with add/remove
    usePauseSites.ts       # paused websites list with add/change/remove
  lib/
    env.ts                 # isExtension(): detects the extension context
    host.ts                # hostname normalising and matching, local date key
    pauseStorage.ts        # storage keys, defaults, option ranges, storage helpers
    time.ts                # formatTime() for the clock faces
  types/                   # shared TypeScript types
  background.ts            # service worker: redirects paused websites to the friction page
  App.tsx
  main.tsx                 # entry of the popup app
  index.css                # Tailwind import, theme tokens, Inter font
public/                    # copied to dist/ as is
  manifest.json            # extension manifest (permissions, service worker, popup)
  popup.html               # fixed-size popup that embeds index.html
  favicon.svg
  icons/                   # extension icons (16, 32, 48, 128 px)
  sounds/timer_finish.wav  # sound played when a timer ends
  json/videos.json         # NSDR video list, fetched by the app at runtime
docs/
  concept/                 # concept documents for features
  Coding-Standards.md      # rules for working on this project
index.html                 # entry page of the popup app
friction.html              # entry page of the friction page
vite.config.ts             # build entries: index.html, friction.html, src/background.ts
```

---

## Installation

1. Install [Node.js](https://nodejs.org/) 20 or newer.
2. Clone or download this repository and open a terminal in the project folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
Vite will print a local URL (typically `http://localhost:5173`). Open it in your browser.

---

## Available scripts

- `npm run dev`: start the Vite dev server with hot module reloading
- `npm run build`: type-check the project and produce a production build in `dist/`
- `npm run preview`: serve the production build locally
- `npm run lint`: run ESLint over the project

---

## Google Chrome Extension

As a bonus, you can install Focus Forge as an extension in Google Chrome so that the focus timer is always within easy reach. The extension opens the app as a fixed-size popup from the toolbar, so you don't need to keep a browser tab open just for the timer.

1. Build the project:
   ```bash
   npm run build
   ```
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the generated `dist/` folder.
5. Pin the Focus Forge icon to the toolbar for one-click access to the timer.

The extension asks for the permissions `storage` (to keep the paused websites), `webNavigation` (to notice that you are opening a paused website) and `activeTab` (for the "Add current site" button). Chrome shows the `webNavigation` permission as "Read your browsing history" when you install it. The URLs are only compared with your list on your device and are never stored or sent anywhere.

Whenever you make changes to the app, rerun `npm run build` and click the refresh icon on the extension's card in `chrome://extensions` to pick up the new version.