# 🎓 Modeus Student Enhancer (MSE)

[🇷🇺 Русский](readme.md) | 🇬🇧 English

[![Latest Release](https://img.shields.io/github/v/release/student1245/Modeus-Student-Enhancer?label=version&color=16a34a)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)
[![Firefox Add-on](https://img.shields.io/amo/v/modeus-student-enhancer?label=firefox&color=FF7139&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey.svg)](LICENSE)

Free open-source browser extension for [UTMN Modeus](https://utmn.modeus.org): human-readable building names instead of cryptic codes, friends' schedules and shared classes in 1 click, teacher reviews, maximum points in grades, smart PE picker, and protection against sudden session logouts.

---

## Preview

<p align="center">
  <a href="docs/img/release-calendar.png"><img src="docs/img/release-calendar.png" alt="Modeus weekly schedule enhanced with MSE" width="100%"></a>
  <br>
  <sub>Readable campus names, classmates list, and shared-class highlights</sub>
</p>

| Smart PE Planner | Transparent Grades & Missed Points |
| :---: | :---: |
| <a href="docs/img/release-pe-grid.png"><img src="docs/img/release-pe-grid.png" alt="Weekly PE grid with friend schedule overlay" width="100%"></a><br>Weekly PE grid with filters, friend's schedule, and live slot counts | <a href="docs/img/release-grades.png"><img src="docs/img/release-grades.png" alt="Grades table with max points and missed total" width="100%"></a><br>Maximum points per class (`1.36 /3`) and total missed points |

| Teacher Reviews in Class Cards | Anonymous In-Portal Review Form |
| :---: | :---: |
| <a href="docs/img/release-reviews-tooltip.png"><img src="docs/img/release-reviews-tooltip.png" alt="Teacher review tooltip inside class details" width="100%"></a><br>Ratings and tags on hover + quick button to add the first review | <a href="docs/img/release-reviews-modal.png"><img src="docs/img/release-reviews-modal.png" alt="Anonymous teacher review modal" width="100%"></a><br>No Google login required — zero student name, group, or ID sent |

---

## How to install

[![Get the Add-on on Mozilla Add-ons](https://img.shields.io/badge/Get%20the%20Add--on-Firefox%20Add--ons-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/)
[![Download ZIP from GitHub Releases](https://img.shields.io/badge/Download%20ZIP-Chrome%20%7C%20Yandex%20%7C%20Edge-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest)

### Firefox (Desktop) — 1-click install
Install from [**Mozilla Add-ons (AMO)**](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/), then open [Modeus](https://utmn.modeus.org/schedule-calendar/) and grant domain access when prompted. Updates arrive automatically.

### Chrome, Yandex, Edge, Opera, Brave, Vivaldi — manual ZIP
1. Download the `.zip` from the [latest release](https://github.com/student1245/Modeus-Student-Enhancer/releases/latest) (*Assets*) and **unpack** it into a permanent folder (e.g., Documents).
2. Open your browser's extensions page (`chrome://extensions`, `browser://extensions`, or `edge://extensions`) and enable **"Developer mode"** in the top-right corner.
3. Click **"Load unpacked"** and select the extracted folder.
4. Open [Modeus](https://utmn.modeus.org/schedule-calendar/) — everything works!

> ⚠️ **Do not delete the folder or turn off "Developer mode":** starting from Chrome 134, the browser automatically disables unpacked extensions when this toggle is switched off.

<details>
<summary>Extensions page URLs & browser compatibility</summary>

| Browser | Extensions page | Support |
| :--- | :--- | :---: |
| **Firefox (Desktop)** | [Mozilla Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/modeus-student-enhancer/) | ✅ (auto-updates) |
| **Google Chrome / Chromium** | `chrome://extensions` | ✅ |
| **Yandex Browser** | `browser://extensions` | ✅ |
| **Microsoft Edge** | `edge://extensions` | ✅ |
| **Opera** | `opera://extensions` | ✅ |
| **Brave** | `brave://extensions` | ✅ |
| **Vivaldi** | `vivaldi://extensions` | ✅ |
| **Safari / Mobile browsers** | — | ❌ not supported |

</details>

---

## Security & FAQ

- **Can I trust this extension?** Yes — the full source code is unminified ES6+ with zero build steps, and data handling is documented in [PRIVACY.md](PRIVACY.md). MSE runs strictly inside your browser tab, never bypasses Modeus permissions, and never modifies grades or enrollments without your click.
- **Where are the "Remember me" password and my friends list stored?** Strictly locally on your device. Your password is encrypted, filled only on the official UTMN SSO login page, and wiped if you disable the toggle or hit a login error.
- **Are submitted reviews really anonymous?** Yes — no Google login is required, and your name, student ID, group, session, or cookies are never read or sent. You can inspect the exact payload inside the modal preview and in `F12 -> Network`.
- **How do updates work?** In **Firefox**, updates are delivered automatically via AMO. In **Chrome / Yandex / Edge / Opera / Brave**, an update banner appears at the top of the schedule: download the fresh `.zip` from Releases, replace files in the same folder (settings and friends stay intact), and click **↻** on the extensions page.

<details>
<summary>More on review moderation and project status</summary>

- **Review database:** aggregated from student discussions and updated via in-portal submissions. If a teacher has no reviews yet, a quick-add button appears inside class cards and the PE picker.
- **Anti-spam & reliability:** new reviews go through a pre-moderation queue with cooldowns (`60s` between reviews / `6h` per teacher). On network loss, the modal and draft remain intact so you can retry.
- **Affiliation:** MSE is an independent student initiative, not affiliated with UTMN or the Modeus team.

</details>

---

## Feedback & Development

- **Questions, bugs, or ideas:** message **[@Theguestroom_bot](https://t.me/Theguestroom_bot)** on Telegram or open an issue on [GitHub Issues](https://github.com/student1245/Modeus-Student-Enhancer/issues).
- **For developers:** Zero-Build ES6+ architecture is documented in [docs/architecture.md](docs/architecture.md); run tests with `node --test tools-src/*.test.js`. Pull requests are welcome!
