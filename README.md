<div align="center">

# 🦴 Vesalio

**Free 3D human anatomy atlas for study**

Skeleton · joints · ligaments · muscles · vessels · nerves · organs

[![Website](https://img.shields.io/badge/Website-open-2ea44f?style=for-the-badge)](https://pwndatomic.github.io/Vesalio/)
[![Release](https://img.shields.io/badge/Downloads-releases-0366d6?style=for-the-badge)](https://github.com/PwndAtomic/Vesalio/releases/latest)

![Windows](https://img.shields.io/badge/Windows-0078D6?logo=windows&logoColor=white)
![Android](https://img.shields.io/badge/Android-3DDC84?logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/iPhone-000000?logo=apple&logoColor=white)
![Web](https://img.shields.io/badge/Web-4285F4?logo=googlechrome&logoColor=white)

</div>

> ⚠️ **Education only.** Not intended for diagnosis or clinical decisions.

Vesalio is named after Andreas Vesalius, founder of modern anatomy.

---

## ✨ Features

- 🧍 Full 3D body with layers: skeleton, joints, ligaments, muscles, vessels, nerves and organs
- 🏷️ Latin and Dutch names (Latin only at the first start, Dutch and English optional)
- 📝 Quiz, spaced-repetition flashcards for each structure, atlas, course, Study+ and exams
- 🔎 Anatomy reference library with 2,519 human-linked Uberon terms, synonyms, FMA IDs and classifications
- 🖼️ Visual flashcards built from actual anatomical 3D meshes, with red highlighting, four angles and optional neighbouring structures; no AI-generated anatomical images.
- 🩻 Independently toggle or solo anatomical sublayers, including arteries, veins, nerves, fascia, tendons, cartilage and organ systems. A separate skin layer is available with BodyParts3D.
- 🧠 Structure-specific cards for origin, insertion, function, innervation, blood supply, course and region when data exists
- 📱 Adaptive phone and tablet panels, touch-friendly tools, adjustable sheets and selected-structure study shortcuts
- 🗺️ Individual anatomy pages and regional study guides (English / Dutch)
- 🔒 No account, no ads, progress stays on your device

---

## Start learning

- [Open the interactive 3D atlas](https://pwndatomic.github.io/Vesalio/app/)
- [Study guides in English](https://pwndatomic.github.io/Vesalio/learn/) · [Nederlandse anatomiegids](https://pwndatomic.github.io/Vesalio/nl/anatomie/)
- [Download center](https://pwndatomic.github.io/Vesalio/#downloads) · [Latest native release](https://github.com/PwndAtomic/Vesalio/releases/latest)
- Select any structure and choose **Practise this structure** to open its flashcard deck. Filter cards by layer, anatomical group, side, region, name or knowledge field. Extra reference terms are searchable in the anatomy reference library; terms without a model match are explicitly marked as reference-only.

## 📥 Installation

All files are on the **[Releases](https://github.com/PwndAtomic/Vesalio/releases/latest)** page. Each release holds the Windows installer, the portable Windows app, the Android APK and the iPhone IPA of one version.

| Platform | File | Install |
|---|---|---|
| 🌐 Website | - | [Open in the browser](https://pwndatomic.github.io/Vesalio/) |
| 🪟 Windows (installer) | `...-Setup-<version>.exe` | Double-click and follow the wizard |
| 🪟 Windows (portable) | `...-Portable-<version>.exe` | Double-click, no installation needed |
| 🤖 Android | `.apk` | See below |
| 🍎 iPhone / iPad (web app) | - | Safari → Share → Add to Home Screen (see below) |
| 🍎 iPhone / iPad (IPA) | `.ipa` | See below (iloader) |

### 🌐 Website

Open **<https://pwndatomic.github.io/Vesalio/>** in a modern browser. Nothing to install.

### 🪟 Windows: installer

1. Download the `Setup` file from the [latest release](https://github.com/PwndAtomic/Vesalio/releases/latest).
2. Run it and choose the install folder.
3. Open Vesalio from the Start menu.

> Seeing *"Windows protected your PC"*? Click **More info → Run anyway**. The app is not code-signed.

### 🪟 Windows: portable

1. Download the `Portable` file.
2. Put it in any folder (or on a USB stick).
3. Double-click to start.

### 🤖 Android (APK)

1. Download the `.apk` file on your phone.
2. Open it and allow **Install unknown apps** for your browser or file manager.
3. Tap **Install**.

### 🍎 iPhone / iPad: web app (no computer needed)

Add the website to your Home Screen so it opens like an app. No Apple ID or file download required.

1. Open **<https://pwndatomic.github.io/Vesalio/>** in **Safari**.
2. Tap the **Share** button (square with an arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. Vesalio now appears on your Home Screen.

> It must be done in Safari. On iPhone, other browsers may not show the option.

### 🍎 iPhone / iPad: IPA via iloader

The IPA is unsigned and not on the App Store. Install it with [iloader](https://github.com/nab138/iloader) using an Apple ID.

1. **Windows:** install iTunes (needed for `usbmuxd`). **macOS:** already included.
2. Download iloader from its [official releases](https://github.com/nab138/iloader/releases) and install it.
3. Download the `.ipa` file from the [Vesalio release](https://github.com/PwndAtomic/Vesalio/releases/latest).
4. Connect your iPhone with a cable and unlock it. Tap **Trust** on the device.
5. Open iloader and sign in with your Apple ID.
6. Choose **Import IPA** and select the Vesalio `.ipa` file.
7. On the iPhone: **Settings → General → VPN & Device Management** → trust your Apple ID profile.
8. If asked, enable **Developer Mode** (**Settings → Privacy & Security**) and restart.

> With a free Apple ID the app expires after 7 days and must be reinstalled.

---

## 🔄 Updates

There is no automatic updating. The app tells you when a newer version is available. Download it from [Releases](https://github.com/PwndAtomic/Vesalio/releases/latest).

## 🔐 Privacy

- No account and no advertising.
- Anonymous user counting (coarse classes only, no name or address). Can be switched off in **Settings**.
- The app checks for a newer version.

---

## 🛠️ Build it yourself

This repository holds the source files. With Node.js 22: `npm install`, then `npm run build` (the website, in `www-web/`) or `npm run dist` (the Windows app, in `release/`). The finished apps and the website are built and published automatically.

---

## Cloudflare Pages (optional mirror)

The production website is built in `PwndAtomic/Vesalio-Old` and published to this repository's `gh-pages` branch. Connect Cloudflare Pages to that branch, **not main** (the clean main export currently lacks the generated BodyParts3D data).

| Cloudflare setting | Value |
|---|---|
| Project name | `vesalio` (if available) |
| Production branch | `gh-pages` |
| Framework preset | None |
| Build command | `node pages-deploy.mjs` |
| Build output directory | `.` |
| Root directory | repository root |
| Environment | `NODE_VERSION=22` |

Wait for the upstream Browser version workflow to publish the deployment helper before connecting. Disable preview builds if not needed. The workflow retains GitHub Pages and publishes models first at the existing asset host. The helper validates the external model manifest, CSP, BodyParts3D data and Pages file limits. No npm install is required for the Pages mirror. Existing model files are public and can be requested cross-origin; analytics/feedback allow the exact new origin.

**Before sharing the new URL:** verify 3D models in both model sets, analytics test, feedback, PWA installation, offline reload and update detection on the new host. GitHub Pages remains open. The canonical URL initially stays GitHub Pages to avoid pointing search engines at an unverified domain. Once verified, switch the default canonical in `public/pages-deploy.mjs` in Vesalio-Old to the new URL (both sites then share the new canonical), and submit the new sitemap in Google Search Console.

**Transfer data (after the migration page has been published):** close other Vesalio tabs, open [migration on GitHub Pages](https://pwndatomic.github.io/Vesalio/migration.html) and download your local backup; open the same `migration.html` path at the new host and import before opening the app. Existing destination entries are preserved unless replacement is explicitly selected. Both sites retain separate browser storage; models and thumbnail caches must be downloaded again. Do not share the private backup file.

---

## 📜 Licences and sources

Model-based flashcard illustrations reuse the licensed geometry. The standalone BodyParts3D skin export is derived from mesh FJ2810 (Cutis); the existing ID is retained. [DBCLS licence information](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) lists CC BY 4.0; older assets retain CC BY-SA 2.1 Japan attribution and applicable conditions. Anatomical groupings are based on the model terminology and are not clinically verified.

**Program code:** MIT. The models, data, texts and pictures below keep their own licences.

### 3D models and data

| Source | Used for | Licence |
|---|---|---|
| [Z-Anatomy](https://www.z-anatomy.com/) (Lluis Vinent Juanico and contributors) | 3D models, Latin names | CC BY-SA 4.0 |
| [BodyParts3D](https://lifesciencedb.jp/bp3d/) (DBCLS) | Bone, muscle, vessel and organ meshes inside Z-Anatomy | CC BY 4.0 (older files CC BY-SA 2.1 JP) |
| Wikipedia | Short descriptions | CC BY-SA 3.0 |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Copyright) | Muscle, nerve and skeletal facts | CC0 |
| [Uberon contributors](https://obophenotype.github.io/uberon/) | 2,519 human-linked anatomy terms, synonyms, FMA cross-references, is-a relations; filtered from [2026-11-05 release](https://github.com/obophenotype/uberon/releases/tag/v2026-11-05) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [NCI SEER Training Modules: Anatomy & Physiology](https://training.seer.cancer.gov/anatomy/) (NIH, National Cancer Institute) | Original bilingual function summaries with section-level citations; no graphic assets | [NCI reuse policy](https://www.cancer.gov/policies/copyright-reuse), text copyright-free unless otherwise noted |
| [Anatomy Standard](https://www.anatomystandard.com/) (J. Šavlovskis, K. Raits) | Terms, pages, pictures | CC BY-NC 4.0 (**non-commercial**) |

### Taken from other projects

| Project | Used for | Licence |
|---|---|---|
| [Anatomy Studio](https://github.com/anaba5is/anatomy-studio) | Course (labs and questions), CT slices, ear model | MIT, Copyright (c) 2026 ashemag: the original notice is in [`LICENSES/Anatomy-Studio-MIT.txt`](LICENSES/Anatomy-Studio-MIT.txt) and next to the course data in [`public/data-course/`](public/data-course/LICENSE-Anatomy-Studio.txt); models incl. CC BY 4.0, CC BY-SA 4.0, CC BY-SA 2.1 JP |
| [3D Slicer](https://slicer.org/) SampleData CTChest, through Anatomy Studio | Chest CT slices (T1–T12): windowed WebP slices prepared by Anatomy Studio from the Slicer CTChest sample | [3D Slicer License v1.0, Part B](LICENSES/3D-Slicer-Part-B.txt) with the required Brigham and Women's Hospital preface (copy in [`public/ct/`](public/ct/LICENSE-3D-Slicer-Part-B.txt)) |
| [TotalSegmentator CT Lite](https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite), case s1045, through Anatomy Studio | Abdominal CT slices (L1–L5), prepared by Anatomy Studio. TotalSegmentator: Jakob Wasserthal and collaborators ([project](https://github.com/wasserth/TotalSegmentator)); combined labels and CT volumes by YongchengYAO | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Live Anatomy Atlas](https://github.com/musi27/live-anatomy-atlas) | Notes and nerve maps (data and texts only) | Code GPL-3.0+ or CC BY-SA 4.0; models incl. OpenEar CC BY 4.0, Brain for Blender CC BY-SA 3.0 |

Details of the CT slices: [`public/ct/ATTRIBUTION.txt`](public/ct/ATTRIBUTION.txt).

### Software in the apps

| Package | Licence |
|---|---|
| three.js | MIT |
| React / React DOM | MIT |
| Electron (Windows) | MIT + Chromium licences |
| Capacitor (iPhone, Android) | MIT |
| Inter font | SIL OFL 1.1 |

### Please note

- Any build containing the Z-Anatomy model must offer those model parts under **CC BY-SA 4.0**.
- Anatomy Standard material may be used **for non-commercial purposes only**.
- Two Z-Anatomy parts (kidney, inner ear) are reported by a third party as non-commercial; this is not verified.
- The course and notes from the source projects have not been reviewed by a teacher or institution. The new ontology matches are automatic and not reviewed; Uberon is cross-species. The National Cancer Institute (NCI) does not endorse this translation and no endorsement by NCI should be inferred.

Full details: [`NOTICE.md`](NOTICE.md) · [`CREDITS.md`](CREDITS.md) · [`THIRD_PARTY_LICENSES.txt`](THIRD_PARTY_LICENSES.txt)

---

<div align="center">

Made by [PwndAtomic](https://github.com/PwndAtomic) · Education only

</div>
