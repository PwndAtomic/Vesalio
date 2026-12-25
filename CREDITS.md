# CREDITS - Vesalio

Generated from CREDITS.json by scripts/generate-legal.mjs. Do not edit by hand.

> The 3D model in this app comes from Z-Anatomy (CC BY-SA 4.0), which is built on BodyParts3D; the descriptions come from Wikipedia (CC BY-SA 3.0). You may use and adapt them, also commercially, but you must keep the attributions, say what you changed, and anything that contains the model or a modified copy of it (the installer, the portable build, an edited model file) must offer the model parts under the same license. The program code of this app is not covered by those licenses. This is a summary, not legal advice.

## Included in this build

### Z-Anatomy
- Attribution: Z-Anatomy - The libre 3D atlas of anatomy, CC BY-SA 4.0
- Author: Lluis Vinent Juanico and the Z-Anatomy contributors
- License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Source: https://www.z-anatomy.com/
- Used for: All layers (3D models, Latin names, landmark positions)
- Status: Exported from the Z-Anatomy Blender file into GLB files (one per body system, uncompressed). Changes: collections exported separately, curves converted to meshes, modifiers applied, text labels and pins left out (the pins give the landmark positions). A third party reports two parts of the Z-Anatomy data as non-commercial (kidney: CC BY-NC; inner ear: CC BY-NC-SA); this is not verified. See data-report.md after a build.

### BodyParts3D
- Attribution: BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan
- Author: The Database Center for Life Science (DBCLS)
- License: CC BY-SA 2.1 Japan (https://creativecommons.org/licenses/by-sa/2.1/jp/)
- Source: https://lifesciencedb.jp/bp3d/
- Used for: Most bone, muscle, vessel and organ meshes inside Z-Anatomy
- Status: Z-Anatomy is built on BodyParts3D. The publisher now lists BodyParts3D as CC BY 4.0; older files carry CC BY-SA 2.1 Japan; the stricter credit is kept.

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

## Not included (source, candidate or user-supplied)

### Terminologia Anatomica, second edition (TA2)
- Attribution: Latin structure names follow Terminologia Anatomica (TA2) as far as could be checked. They were not compared with the official TA2.csv file.
- Author: FIPAT (Federative International Programme for Anatomical Terminology)
- License: Reference only: no TA2 file is bundled (https://ifaa.unifr.ch/)
- Source: https://ifaa.unifr.ch/
- Used for: Latin names in data/*.json
- Status: UNVERIFIED against the official file; see UNVERIFIED.md.

