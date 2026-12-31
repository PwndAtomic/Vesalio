# CREDITS - Anatavio

Generated from CREDITS.json by scripts/generate-legal.mjs. Do not edit by hand.

> The 3D model in this app comes from Z-Anatomy (CC BY-SA 4.0), which is built on BodyParts3D; the descriptions come from Wikipedia (CC BY-SA 3.0). You may use and adapt them, also commercially, but you must keep the attributions, say what you changed, and anything that contains the model or a modified copy of it (the installer, the portable build, an edited model file) must offer the model parts under the same license. The program code of this app is not covered by those licenses. This is a summary, not legal advice.

## Included in this build

### Z-Anatomy
- Attribution: Z-Anatomy - The libre 3D atlas of anatomy, CC BY-SA 4.0
- Author: Lluis Vinent Juanico and the Z-Anatomy contributors
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://www.z-anatomy.com/
- Used for: All layers (3D models, Latin names, landmark positions)
- Status: Exported from the Z-Anatomy Blender file into GLB files (one per body system, compressed with Meshopt except the skeleton). Changes: collections exported separately, curves converted to meshes, modifiers applied, text labels and pins left out (the pins give the landmark positions), geometry compressed. A third party reports two parts of the Z-Anatomy data as non-commercial (kidney: CC BY-NC; inner ear: CC BY-NC-SA); this is not verified. See data-report.md after a build.

### BodyParts3D
- Attribution: BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan
- Author: The Database Center for Life Science (DBCLS)
- License: CC BY-SA 2.1 Japan (https://creativecommons.org/licenses/by-sa/2.1/jp/)
- Source: https://lifesciencedb.jp/bp3d/
- Used for: Meshes inside Z-Anatomy and the separate BodyParts3D model set, including skin and study-card renders
- Status: Z-Anatomy is built on BodyParts3D. The standalone BodyParts3D 4.0 export also separates skin mesh FJ2810 (Cutis) into its own GLB. Changes: OBJ-to-GLB conversion, rescaling to metres, model alignment and compression. The publisher lists CC BY 4.0 at https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html; older files carry CC BY-SA 2.1 Japan; the stricter credit is kept.

### Wikipedia (definitions stored in the Z-Anatomy file)
- Attribution: Wikipedia - CC-BY-SA 3.0
- Author: Wikipedia contributors
- License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)
- Source: https://www.wikipedia.org/
- Used for: Structure descriptions
- Status: First paragraph of the English Wikipedia article per structure, shortened; each description shows the source.

### Anatomy Standard term lists
- Attribution: Terms and captions: Anatomy Standard (anatomystandard.com), CC BY-NC 4.0. Non-commercial use only.
- Author: Jānis Šavlovskis and Kristaps Raits (Anatomy Standard)
- License: CC BY-NC 4.0 (non-commercial) (https://creativecommons.org/licenses/by-nc/4.0/)
- Source: https://www.anatomystandard.com/
- Used for: Info panel (Anatomy Standard box) and the Anatomy Standard quiz
- Status: Downloaded once when the app is built (scripts/fetch-anatomy-standard.mjs) and stored as data/anatomy-standard.json: the Latin and English terms of the lists next to their illustrations, the page titles and captions. No images. If the download fails the file stays empty and the app works without it. NON-COMMERCIAL: remove data/anatomy-standard.json before any commercial use.

### Live Anatomy Atlas (MRCS notes and nerve maps)
- Attribution: The curated structure notes (MRCS notes) and the six regional nerve maps come from Live Anatomy Atlas by musi27 and contributors, used under CC BY-SA 4.0 (the repository offers GPL-3.0-or-later or CC BY-SA 4.0 at the user's choice). The texts are English and marked as draft by their authors.
- Author: musi27 and the Live Anatomy Atlas contributors (github.com/musi27/live-anatomy-atlas)
- License: GPL-3.0-or-later or CC BY-SA 4.0, at your choice (application code and curated content); its 3D models carry their own licences (https://github.com/musi27/live-anatomy-atlas)
- Source: https://github.com/musi27/live-anatomy-atlas
- Used for: MRCS notes and nerve maps
- Status: Imported by the workflow "MRCS import" (scripts/mrcs-import.mjs) into data-mrcs/. The Dutch interface text around them was written for this app. The texts of the notes are shown as they are, in English. The licence option CC BY-SA 4.0 was chosen here; the repository README lists it next to GPL-3.0-or-later. The licences of the 3D models inside Live Anatomy Atlas (Z-Anatomy CC BY-SA 4.0, BodyParts3D, OpenEar, Brain for Blender and others) are not used here: this app uses its own model files.

### Inter (variable)
- Attribution: Inter font, (c) The Inter Project Authors, SIL Open Font License 1.1, via the npm package @fontsource-variable/inter.
- Author: The Inter Project Authors (Rasmus Andersson), packaged by Fontsource
- License: SIL Open Font License 1.1 (https://openfontlicense.org/)
- Source: https://rsms.me/inter/
- Used for: User interface text
- Status: Bundled in the app (included by the build from the npm package).

### three.js
- Attribution: three.js, (c) three.js authors, MIT license.
- Author: three.js authors
- License: MIT (https://github.com/mrdoob/three.js/blob/dev/LICENSE)
- Source: https://threejs.org/
- Used for: 3D rendering
- Status: Bundled in the app.

### React and React DOM
- Attribution: React, (c) Meta Platforms, Inc. and affiliates, MIT license.
- Author: Meta Platforms, Inc. and affiliates
- License: MIT (https://github.com/facebook/react/blob/main/LICENSE)
- Source: https://react.dev/
- Used for: User interface
- Status: Bundled in the app.

### Electron (with Chromium and Node.js)
- Attribution: Electron, MIT license. The licenses of Chromium and the bundled components are in LICENSES.chromium.html and LICENSE.electron.txt next to the executable.
- Author: OpenJS Foundation, GitHub and contributors
- License: MIT, plus the licenses of Chromium and its components (https://github.com/electron/electron/blob/main/LICENSE)
- Source: https://www.electronjs.org/
- Used for: Application runtime
- Status: Bundled in the installer and the portable build.

### Anatomy Studio (course, CT slices and ear model)
- Attribution: Anatomy Studio, Copyright (c) 2026 ashemag, MIT License. The original copyright and MIT permission notice is in LICENSES/Anatomy-Studio-MIT.txt and travels with the course data (public/data-course/LICENSE-Anatomy-Studio.txt).
- Author: ashemag and the Anatomy Studio contributors (github.com/anaba5is/anatomy-studio)
- License: MIT (https://github.com/anaba5is/anatomy-studio/blob/main/LICENSE)
- Source: https://github.com/anaba5is/anatomy-studio
- Used for: Course labs and questions, CT slices, ear model
- Status: The labs and questions of the Course, the CT slices and the ear model were imported from Anatomy Studio. The Dutch course text is a translation and rewrite made for this app and has not been reviewed by a teacher. The licences Anatomy Studio lists for its own sources are repeated as listed and were not checked at the original sources.

### 3D Slicer SampleData CTChest (chest CT slices)
- Attribution: All or portions of this licensed product (such portions are the "Software") have been obtained under license from The Brigham and Women's Hospital, Inc. and are subject to the following terms and conditions: see LICENSES/3D-Slicer-Part-B.txt (3D Slicer License v1.0, Part B). Chest CT images: windowed WebP slices prepared by Anatomy Studio from the 3D Slicer CTChest sample.
- Author: The 3D Slicer project (The Brigham and Women's Hospital, Inc.); slices prepared by Anatomy Studio
- License: 3D Slicer License v1.0, Part B (https://slicer.org/LICENSE)
- Source: https://github.com/Slicer/SlicerTestingData/releases/download/SHA256/4507b664690840abb6cb9af2d919377ffc4ef75b167cb6fd0f747befdb12e38e
- Used for: CT slices, chest (T1 to T12)
- Status: The 32 paired axial chest CT slices (soft tissue and lung windows, 320x256 WebP) in public/ct/ were prepared by Anatomy Studio from the Slicer SampleData CTChest dataset (CT-chest.nrrd). They are modified versions of the data, not the original. Part B of the licence with its required preface travels with them (public/ct/LICENSE-3D-Slicer-Part-B.txt, LICENSES/3D-Slicer-Part-B.txt).

### TotalSegmentator CT Lite, case s1045 (abdominal CT slices)
- Attribution: TotalSegmentator CT Lite, case s1045: TotalSegmentator dataset by Jakob Wasserthal and collaborators (University Hospital Basel, https://github.com/wasserth/TotalSegmentator); combined labels and CT volumes by YongchengYAO (https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Abdominal CT slices prepared by Anatomy Studio.
- Author: Jakob Wasserthal and collaborators, University Hospital Basel (TotalSegmentator); combined labels and CT volumes by YongchengYAO; slices prepared by Anatomy Studio
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://huggingface.co/datasets/YongchengYAO/TotalSegmentator-CT-Lite
- Used for: CT slices, abdomen (L1 to L5)
- Status: The 28 paired axial abdominal CT slices (soft tissue and bone windows, 320x256 WebP) in public/ct/ were prepared by Anatomy Studio from case s1045 (male, no pathology) and registered by Anatomy Studio to L1 to L5. They are adaptations of the data. See public/ct/ATTRIBUTION.txt. The series with names (ct-abdomen) was cut again from the same case by scripts/ct-mri-build.py, with the structure masks of the dataset merged into one label picture per slice; the names come from the label list on the dataset card.

### TotalSegmentator MRI dataset, version 3.0.0 (MRI slices)
- Attribution: TotalSegmentator MRI dataset v3.0.0, Wasserthal J, Akinci D'Antonoli T, et al., University Hospital Basel, Zenodo, doi 10.5281/zenodo.22688334, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Citation of the paper: Akinci D'Antonoli T, et al. TotalSegmentator MRI: Robust Sequence-independent Segmentation of Multiple Anatomic Structures in MRI. Radiology 2025.
- Author: Jakob Wasserthal, Tugba Akinci D'Antonoli and collaborators, University Hospital Basel
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://doi.org/10.5281/zenodo.22688334
- Used for: MRI slices with structure names (CT tab)
- Status: One scan per region (abdomen, pelvis, brain, shoulder) was taken from version 3.0.0 only (versions 1 and 2 are CC BY-NC-SA and are not used). Changes: slices selected, cropped, windowed and resized to WebP; the per-structure masks were merged into one label picture per slice (scripts/ct-mri-build.py). Which case is used is written in the series file (public/ct/mri-*.json).

### Uberon – human-linked anatomy reference subset
- Attribution: Uberon contributors, Uberon basic release 2026-11-05, CC BY 3.0.
- Author: Uberon contributors
- License: CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/)
- Source: https://obophenotype.github.io/uberon/
- Used for: Anatomy reference library and terminology panel
- Status: Filtered to human-reference-atlas or FMA-linked entries with an exact model label; extracted labels, exact synonyms, FMA IDs and is-a relations, and native Uberon definitions only. The linking is automatic and not reviewed; this is a cross-species ontology. No new geometry is supplied.

### NCI SEER Training Modules: Anatomy & Physiology
- Attribution: Adapted from the National Cancer Institute (NIH), SEER Training Modules. The National Cancer Institute (NCI) does not endorse this translation and no endorsement by NCI should be inferred.
- Author: US National Institutes of Health, National Cancer Institute
- License: NCI copyright-free text unless otherwise indicated; original bilingual summaries (https://www.cancer.gov/policies/copyright-reuse)
- Source: https://training.seer.cancer.gov/anatomy/
- Used for: Function cards and structure information
- Status: Original short Dutch and English educational summaries of organ function, with links to the relevant modules. No illustrations, logos or third-party assets copied. Not clinically reviewed.

## Not included (source, candidate or user-supplied)

### Terminologia Anatomica, second edition (TA2)
- Attribution: Latin structure names follow Terminologia Anatomica (TA2) as far as could be checked. They were not compared with the official TA2.csv file.
- Author: FIPAT (Federative International Programme for Anatomical Terminology)
- License: Reference only: no TA2 file is bundled (https://ifaa.unifr.ch/)
- Source: https://ifaa.unifr.ch/
- Used for: Latin names in data/*.json
- Status: UNVERIFIED against the official file; see UNVERIFIED.md.

### Human Reference Atlas – female reference organ set v1.10
- Attribution: Browne, Kristen; Schlehlein, Heidi. 3D Reference Organ Set for Female, v1.10. HuBMAP (2026). DOI 10.48539/HBM637.DWBM.744. CC BY 4.0.
- Author: Kristen Browne and Heidi Schlehlein / HuBMAP
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://humanatlas.io/3d-reference-library
- Used for: Atlas Lab reference anatomy and optional WebXR preview
- Status: On-demand original GLB from the HRA CDN. Display only: fitted camera and lighting, no edits to source geometry. Separate from Z-Anatomy.

### Normal posteroanterior (PA) chest radiograph (X-ray).jpg
- Attribution: Mikael Häggström — Normal posteroanterior (PA) chest radiograph (X-ray).jpg — CC0 1.0
- Author: Mikael Häggström
- License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
- Source: https://commons.wikimedia.org/wiki/File:Normal_posteroanterior_(PA)_chest_radiograph_(X-ray).jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Normal lateral chest radiograph (X-ray).jpg
- Attribution: Mikael Häggström — Normal lateral chest radiograph (X-ray).jpg — CC0 1.0
- Author: Mikael Häggström
- License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
- Source: https://commons.wikimedia.org/wiki/File:Normal_lateral_chest_radiograph_(X-ray).jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### X-ray of normal wrist by dorsoplantar projection.jpg
- Attribution: Mikael Häggström — X-ray of normal wrist by dorsoplantar projection.jpg — CC0 1.0
- Author: Mikael Häggström
- License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
- Source: https://commons.wikimedia.org/wiki/File:X-ray_of_normal_wrist_by_dorsoplantar_projection.jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### X-ray of a normal knee by lateral projection.jpg
- Attribution: Mikael Häggström — X-ray of a normal knee by lateral projection.jpg — CC0 1.0
- Author: Mikael Häggström
- License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
- Source: https://commons.wikimedia.org/wiki/File:X-ray_of_a_normal_knee_by_lateral_projection.jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### X-ray of normal ankle - lateral.jpg
- Attribution: Mikael Häggström — X-ray of normal ankle - lateral.jpg — CC0 1.0
- Author: Mikael Häggström
- License: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
- Source: https://commons.wikimedia.org/wiki/File:X-ray_of_normal_ankle_-_lateral.jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### CT Scan General Illustration Upper Abdomen.jpg
- Attribution: Ptrump16 — CT Scan General Illustration Upper Abdomen.jpg — CC BY-SA 4.0
- Author: Ptrump16
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:CT_Scan_General_Illustration_Upper_Abdomen.jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### KidneyStone.JPG
- Attribution: James Heilman, MD — KidneyStone.JPG — CC BY-SA 3.0
- Author: James Heilman, MD
- License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)
- Source: https://commons.wikimedia.org/wiki/File:KidneyStone.JPG
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Brain-T2-axial.png
- Attribution: Sean Novak — Brain-T2-axial.png — CC BY-SA 4.0
- Author: Sean Novak
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:Brain-T2-axial.png
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### MRI Brain T1 Axial (7).jpg
- Attribution: 511KeV — MRI Brain T1 Axial (7).jpg — CC BY-SA 4.0
- Author: 511KeV
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:MRI_Brain_T1_Axial_(7).jpg
- Used for: Atlas Labs / radiology
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### NLM Visible Human Project - section through the abdomen of a human male.jpg
- Attribution: National Library of Medicine / Visible Human Project — NLM Visible Human Project - section through the abdomen of a human male.jpg — US public domain
- Author: National Library of Medicine / Visible Human Project
- License: US public domain (https://www.nlm.nih.gov/databases/download/vhp.html)
- Source: https://commons.wikimedia.org/wiki/File:NLM_Visible_Human_Project_-_section_through_the_abdomen_of_a_human_male.jpg
- Used for: Atlas Labs / sections
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### NLM Visible Human Project - Section through the head of a human male.jpg
- Attribution: National Library of Medicine / Visible Human Project — NLM Visible Human Project - Section through the head of a human male.jpg — US public domain
- Author: National Library of Medicine / Visible Human Project
- License: US public domain (https://www.nlm.nih.gov/databases/download/vhp.html)
- Source: https://commons.wikimedia.org/wiki/File:NLM_Visible_Human_Project_-_Section_through_the_head_of_a_human_male.jpg
- Used for: Atlas Labs / sections
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Visible Human head slice.jpg
- Attribution: National Library of Medicine / Visible Human Project; Looie496 (modification) — Visible Human head slice.jpg — US public domain
- Author: National Library of Medicine / Visible Human Project; Looie496 (modification)
- License: US public domain (https://www.nlm.nih.gov/databases/download/vhp.html)
- Source: https://commons.wikimedia.org/wiki/File:Visible_Human_head_slice.jpg
- Used for: Atlas Labs / sections
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### PLEXUS BRACHIALIS.jpg
- Attribution: Anatomist90 — PLEXUS BRACHIALIS.jpg — CC BY-SA 3.0
- Author: Anatomist90
- License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)
- Source: https://commons.wikimedia.org/wiki/File:PLEXUS_BRACHIALIS.jpg
- Used for: Atlas Labs / dissection
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Brachial region.jpg
- Attribution: Anatomist90 — Brachial region.jpg — CC BY-SA 3.0
- Author: Anatomist90
- License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)
- Source: https://commons.wikimedia.org/wiki/File:Brachial_region.jpg
- Used for: Atlas Labs / dissection
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Dermatomes labeled, male front-back 3d-shaded.svg
- Attribution: Goran_tek-en; anatomical input Rob Hurt — Dermatomes labeled, male front-back 3d-shaded.svg — CC BY-SA 4.0
- Author: Goran_tek-en; anatomical input Rob Hurt
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:Dermatomes_labeled%2C_male_front-back_3d-shaded.svg
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Dermatomes labeled, female front-back 3d-shaded.svg
- Attribution: Goran_tek-en; anatomical input Rob Hurt — Dermatomes labeled, female front-back 3d-shaded.svg — CC BY-SA 4.0
- Author: Goran_tek-en; anatomical input Rob Hurt
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:Dermatomes_labeled%2C_female_front-back_3d-shaded.svg
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### 202105 Corticospinal tract.svg
- Attribution: DataBase Center for Life Science (DBCLS) — 202105 Corticospinal tract.svg — CC BY 4.0
- Author: DataBase Center for Life Science (DBCLS)
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:202105_Corticospinal_tract.svg
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### 202105 Vestibulsospinal tract.svg
- Attribution: DataBase Center for Life Science (DBCLS) — 202105 Vestibulsospinal tract.svg — CC BY 4.0
- Author: DataBase Center for Life Science (DBCLS)
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:202105_Vestibulsospinal_tract.svg
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Spinal Cord Sectional Anatomy.png
- Attribution: BruceBlaus — Spinal Cord Sectional Anatomy.png — CC BY-SA 4.0
- Author: BruceBlaus
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:Spinal_Cord_Sectional_Anatomy.png
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### Signaling spinal cord.png
- Attribution: Bettina Guebeli — Signaling spinal cord.png — CC BY-SA 4.0
- Author: Bettina Guebeli
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://commons.wikimedia.org/wiki/File:Signaling_spinal_cord.png
- Used for: Atlas Labs / neuro
- Status: Original source image loaded from Wikimedia Commons on demand. No changes to the file; optional display-only zoom/contrast.

### OpenEar library
- Attribution: Sieber et al., OpenEar library (2019), DOI 10.5281/zenodo.1473724.
- Author: Daniel Manuel Sieber, Peter Erfurt, Samuel John, Gabriel Ribeiro dos Santos, Daniel Schurzig, Mads Sølvsten Sørensen, Thomas Lenarz
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Source: https://zenodo.org/records/1473724
- Used for: Reference resource library
- Status: External link only; source dataset not redistributed. User may import individual compatible files.

