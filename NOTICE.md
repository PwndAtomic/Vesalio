# NOTICE: sources and licences

This file lists everything in this repository that comes from somewhere else, the licence it is said to carry, and where the licence text is. The full texts are in `LICENSES/`. This is a summary and not legal advice; the licences are only as reliable as the sources that state them, and several statements below come from the projects themselves and were not checked independently.

## This app's own code

The program code written for Vesalio (called Vesalio before version 1.7.0) is MIT licensed (`LICENSE`): anyone may use it, change it and build on it, also commercially, as long as the copyright notice stays. This covers the code only. The 3D models, data, texts and pictures below keep their own licences. Anything that contains the Z-Anatomy model or a modified copy of it (a built app or website) must offer those model parts under CC BY-SA 4.0, and Anatomy Standard material is non-commercial.

## 3D models and anatomy data

| Source | Used for | Licence | Text file |
|---|---|---|---|
| Z-Anatomy (Lluis Vinent Juanico and contributors), https://www.z-anatomy.com/ | 3D models of all layers, Latin names, landmark positions | CC BY-SA 4.0 | `CC-BY-SA-4.0.txt` |
| BodyParts3D (DBCLS), https://lifesciencedb.jp/bp3d/ | Most bone, muscle, vessel and organ meshes inside Z-Anatomy; the separate BodyParts3D model | CC BY 4.0 (current licence of the publisher); older files carry CC BY-SA 2.1 Japan, the stricter credit is kept | `CC-BY-4.0.txt`, `CC-BY-SA-2.1-JP.txt` |
| Wikipedia contributors | Short structure descriptions | CC BY-SA 3.0 | `CC-BY-SA-3.0.txt` |
| Anatomy Standard (Janis Savlovskis, Kristaps Raits), https://www.anatomystandard.com/ | Terms, captions, pages and pictures of the Anatomy Standard section | CC BY-NC 4.0 as stated in `CREDITS.md`; not independently verified. Non-commercial only, attribution required | `CC-BY-NC-4.0.txt` |

Anatomy Standard: the pages and pictures are not stored in this repository. They are in the separate public data repository `osteoatlas-anatomystandard`, which the app reads when it runs. The website includes Anatomy Standard by default; whoever publishes it must keep to CC BY-NC 4.0 (attribution, no commercial use) and to the terms of anatomystandard.com. It is kept apart from the app's own 3D atlas: the two sources are not mixed.

`CREDITS.md` (generated from `CREDITS.json`) has the full attribution lines for the sources above. It also records that a third party reports two parts of the Z-Anatomy data (kidney, inner ear) as non-commercial; that is not verified.

## Course, CT slices and ear model (from Anatomy Studio)

Source: https://github.com/anaba5is/anatomy-studio. Files: `public/data-course/`, `public/ct/`, `public/ear/`.

**Anatomy Studio copyright and MIT permission notice.** Anatomy Studio is MIT licensed, Copyright (c) 2026 ashemag, as in the LICENSE file of that project. The original notice is in `LICENSES/Anatomy-Studio-MIT.txt`. A copy lies next to the imported course data (`public/data-course/LICENSE-Anatomy-Studio.txt`) and is included in every build (`legal/Anatomy-Studio-MIT.txt`, the Credits page of the app, `THIRD_PARTY_LICENSES.txt` and the installer licence page). The Dutch course text is a translation and rewrite made for this app.

The project lists these licences for its other parts; they are repeated here as listed and were not checked at the original sources:

| Part | Licence as listed by the project |
|---|---|
| BodyParts3D 4.0, Human Reference Atlas, Andreassen, BoneHub, TotalSegmentator | CC BY 4.0 (`CC-BY-4.0.txt`) |
| Z-Anatomy | CC BY-SA 4.0 (`CC-BY-SA-4.0.txt`) |
| BodyParts3D 4.3 (nerves) | CC BY-SA 2.1 Japan (`CC-BY-SA-2.1-JP.txt`) |
| Fonts | SIL Open Font License 1.1 (`OFL-1.1.txt`) |

The course makers say that their material has not been reviewed by a teacher or an institution.

### CT slices (`public/ct/`)

Both series are windowed WebP slices (320x256 grayscale) prepared by Anatomy Studio. Details: `public/ct/ATTRIBUTION.txt`.

| Series | Dataset | Licence | Text file |
|---|---|---|---|
| Chest (thorax T1-T12): `thorax-axial.json`, `soft-*.webp`, `lung-*.webp` | 3D Slicer SampleData `CTChest` (`CT-chest.nrrd`); windowed WebP slices prepared by Anatomy Studio from the Slicer CTChest sample | 3D Slicer License v1.0, Part B, with the required preface from The Brigham and Women's Hospital, Inc. (https://slicer.org/LICENSE) | `3D-Slicer-Part-B.txt` (copy in `public/ct/LICENSE-3D-Slicer-Part-B.txt`) |
| Abdomen (L1-L5): `abdomen-axial.json`, `abd-soft-*.webp`, `abd-bone-*.webp` | TotalSegmentator CT Lite, case s1045: Jakob Wasserthal and collaborators (University Hospital Basel, TotalSegmentator), combined labels and CT volumes by YongchengYAO; slices prepared by Anatomy Studio. https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | `CC-BY-4.0.txt` |

The chest images are modified versions of the Slicer sample data and the abdomen images are adaptations of case s1045; neither series is the original data. The Windows installer, the website and the apps show these credits in the Credits page (CT slices) and in the CT viewer.

## Structure notes and nerve maps (from Live Anatomy Atlas)

Source: https://github.com/musi27/live-anatomy-atlas. Files: `public/data-mrcs/` (structure notes, nerve map lesion data, and its documents `MODEL_CHANGES.md`, `KNOWN_MODEL_ISSUES.md`, `CREDITS.md`). Only data and texts were taken; the project's program code was not copied. The project states:

- Application code: GPL-3.0-or-later or CC BY-SA 4.0, at your choice (`GPL-3.0.txt`, `CC-BY-SA-4.0.txt`).
- 3D models: Z-Anatomy (CC BY-SA 4.0), BodyParts3D (kidneys CC BY 4.0), OpenEar (inner ears, ossicles and eardrums, CC BY 4.0), Brain for Blender (cerebral cortex and white matter, CC BY-SA 3.0).
- CT scan and outlines: DEPICT-RH Multimodal-HC (CC BY 4.0).
- The notes themselves cite Gray's Anatomy (42nd ed.) and Last's Anatomy (12th ed.) as references. Those books are not included. The notes are marked "draft" by their authors and have not been reviewed by a reviewer.

The README of the project does not give a separate licence for the note texts; they are treated here as covered by the project's licences above. If you need certainty, ask the authors.

## Software included in the apps

| Package | Licence |
|---|---|
| three.js | MIT |
| React and React DOM | MIT |
| Electron (Windows build) | MIT, plus the licences of Chromium and its components |
| Capacitor (iPhone and Android builds) | MIT |
| Inter font (via Fontsource) | SIL Open Font License 1.1 |

Licence texts of all npm packages are collected in `THIRD_PARTY_LICENSES.txt`.

## Not included

Terminologia Anatomica (TA2) is a reference only; no TA2 file is bundled. See `UNVERIFIED.md` for what was not checked against the official file.

Education only. Not for diagnosis or clinical decisions.

## Additional anatomy references and flashcards

- **Uberon contributors** — [Uberon basic release 2026-11-05](https://github.com/obophenotype/uberon/releases/tag/v2026-11-05), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The human-linked subset extracts labels, exact synonyms, FMA cross-references, is-a relationships and only native Uberon definitions. Entries are filtered and automatically matched to existing model names; no new 3D geometry is supplied. The ontology covers several species; matches are not reviewed by an anatomist. Source IDs remain in the interface.
- **US National Institutes of Health, National Cancer Institute** — [SEER Training Modules: Anatomy & Physiology](https://training.seer.cancer.gov/anatomy/), [NCI reuse policy](https://www.cancer.gov/policies/copyright-reuse) (text copyright-free unless otherwise indicated). Original short bilingual adaptations with section-level links; no NCI images or logos reproduced. The National Cancer Institute (NCI) does not endorse this translation and no endorsement by NCI should be inferred.
