# 🎓 Modeus Student Enhancer (MSE)

[🇷🇺 Русский](readme.md) | 🇬🇧 English

[![Latest Release](https://img.shields.io/github/v/release/student1245/Modeus-Student-Enhancer?label=version&color=16a34a)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)
[![Firefox Add-on](https://img.shields.io/amo/v/modeus-student-enhancer?label=firefox&color=FF7139&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
![Chromium](https://img.shields.io/badge/Chromium-Chrome%20%7C%20Edge%20%7C%20Yandex%20%7C%20Opera%20%7C%20Brave-4285F4?logo=googlechrome&logoColor=white)
![Platform](https://img.shields.io/badge/platform-UTMN%20Modeus-orange.svg)
![Manifest](https://img.shields.io/badge/manifest-v3-green.svg)
![License](https://img.shields.io/badge/license-MIT-lightgrey.svg)

**Modeus kicks you out mid-session. Buildings are labeled with cryptic codes. Grades are bare numbers with no context.**
This is a free browser extension that fixes all of that — and adds some useful extras on top.

> **Modeus Student Enhancer** — a browser extension for [UTMN Modeus](https://utmn.modeus.org): human-readable building names, teacher reviews, friends' schedules and shared classes in one click, maximum scores in grades, smart PE section picker, and protection against sudden session logouts.

---

## Why do you need this?

| 😫 Regular Modeus | 😎 Modeus with MSE |
| :--- | :--- |
| Constant session logouts | Protects against logouts; with "Remember me" enabled — no more logouts at all |
| Codes like "Building-01", "Building-11" | Human-readable names and addresses ("Main Building", "SocHum") |
| Picking electives blindly | Student reviews on hover over any teacher's name — and if none exist yet, you can anonymously submit the first one right inside Modeus |
| Searching for free slots with friends via Telegram screenshots | A friends list, their schedule from the sidebar, and shared classes highlighted in one click |
| Bare numbers in grades | Fraction with maximum per class (7.5 / 10) |
| Endless list of PE sections | A unified weekly grid of all sections, filtered by your schedule and your friend's |

---

## How it looks:

| Transparent grades | Smart PE picker |
| :---: | :---: |
| <a href="docs/img/grades.png"><img src="docs/img/grades.png" width="100%"></a><br>Fraction with maximum per class | <a href="docs/img/sport-grid.png"><img src="docs/img/sport-grid-crop.png" width="100%"></a><br>Filters + weekly grid · *click to zoom* |

## How to install

[![Get the Add-on on Mozilla Add-ons](https://img.shields.io/badge/Get%20the%20Add--on-Firefox%20Add--ons-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
[![Download ZIP from GitHub Releases](https://img.shields.io/badge/Download%20ZIP-Chrome%20%7C%20Yandex%20%7C%20Edge-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)

The extension works in any popular desktop browser (**Firefox, Yandex Browser, Google Chrome, Edge, Opera, Brave, Vivaldi**):

### Firefox (Desktop) — 1-click install from AMO
1. Install the add-on from [**Mozilla Add-ons (AMO)**](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/) (updates automatically).
2. Open [Modeus](https://utmn.modeus.org/schedule-calendar/) and allow domain access when Firefox prompts (or click the extension icon to grant access).

### Chrome, Yandex, Edge, Opera, Brave, Vivaldi — manual ZIP install
It's not in the Chrome/Edge stores yet, so installation is manual — just a couple of clicks:

1. Download the archive from the [latest release](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest) page (scroll down to the Assets section and click the .zip file).
2. **Unpack the archive** to any convenient folder on your computer (e.g., Documents).

   > ⚠️ **Important:** Do not delete or move this folder after installation — the browser runs the extension directly from it.

3. Open your browser's extensions page by copying the address from the table below into the address bar and pressing Enter.
4. Enable **"Developer mode"** (toggle in the top-right corner).
5. Click "Load unpacked" and select the folder.
6. Go to [Modeus](https://utmn.modeus.org/schedule-calendar/) — everything works!

### Which browser do I have?

| Browser | Extensions page | Support |
| :--- | :--- | :---: |
| Google Chrome / Chromium | `chrome://extensions` | ✅ |
| Yandex Browser | `browser://extensions` | ✅ |
| Microsoft Edge | `edge://extensions` | ✅ |
| Opera | `opera://extensions` | ✅ |
| Brave | `brave://extensions` | ✅ |
| Vivaldi | `vivaldi://extensions` | ✅ |
| Firefox (Desktop) | [Mozilla Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/) | ✅ (auto-updates) |
| Safari | — | ❌ not supported |
| Mobile browsers (Android / iOS) | — | ❌ not supported |

---

> ⚠️ **Do not turn off "Developer mode" after installation.** Starting from Chrome 134, the browser automatically disables unpacked extensions as soon as this toggle is switched off. Keep it on — it's safe.

## Security & FAQ

- **Can I trust this extension?** Yes — the full source code is open in this repository with no build step or obfuscation, so you can read every single line. Full data handling details are in [PRIVACY.md](PRIVACY.md).
- **Will using MSE get my Modeus account banned or break course/PE enrollment?** No. MSE does not hack servers or bypass access controls; it works strictly on top of your open browser tab, makes standard requests on your behalf, and never alters grades or enrollments without your click.
- **Why collect reviews inside Modeus instead of a Google Form, and is it really anonymous?** Anyone can flood an open Google Form with dozens of fake submissions, while enabling Google's spam limit forces a Google account login. Our built-in form resists spam without any Google login: neither your name, student ID, group, Modeus session, nor cookies leave your browser. You can inspect the exact payload right inside the modal preview and in `F12 -> Network`.
- **Where do teacher reviews come from, and what if my teacher has none or info is outdated?** Reviews are aggregated from student discussions and kept up to date with new submissions. When a teacher has no reviews yet, a button appears in both class cards and the PE picker so you can anonymously submit the first one. To avoid accidental duplicates, a second submission for the same teacher unlocks after 6 hours, or you can message [@Theguestroom_bot](https://t.me/Theguestroom_bot) anytime.
- **Why don't submitted reviews appear immediately, and what stops spam?** All submissions enter a private pre-moderation queue rather than going live immediately. Tracker-free bot checks, duplicate cooldowns (`60s` between reviews / `6h` per teacher), server burst quarantine, and manual filtering remove spam and profanity before publication.
- **Will I lose my typed review if the internet drops?** No: on network loss or timeout, the modal stays open, your draft remains intact, and no cooldown lock is recorded — you can simply retry once you are back online.
- **Where are the "Remember me" password and my friends list stored?** Strictly locally on your device in browser storage. The password is only used on the official UTMN SSO login page and is wiped if you disable the toggle or encounter a login error.
- **How do I update the extension when a new version comes out?** In **Firefox**, updates are delivered automatically via Mozilla Add-ons. In **Chrome / Yandex / Edge / Opera / Brave**, an update banner will appear at the top of the schedule: download the new archive from Releases, replace the files in the same extension folder (your settings and friends list stay intact), and click the reload button (**↻**) on your browser's extensions page.
- **Is this an official university project?** No. MSE is an independent student initiative, not affiliated with UTMN or Modeus.

---

## Feedback

Can't install it, found a bug, or have a cool idea for a new feature?
- Message our Telegram bot directly: **[@Theguestroom_bot](https://t.me/Theguestroom_bot)** (the link is also always at the bottom of the Modeus sidebar).
- Or open an issue in the [Issues](https://github.com/student1245/Modeus-Student-Enhancer/issues) tab of this repository.

---

## For developers
A detailed technical breakdown of the architecture is available in [docs/architecture.md](docs/architecture.md). The architecture file is constantly being worked out and modified, in search of a better version of itself. ADR is filled with AI slops and technical inaccuracies, so it will be redesigned or deleted in the future.

---

The project is open for уour PR!
