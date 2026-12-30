# Vesalio: model sources (1.5.1)

## In use
**Z-Anatomy**, https://www.z-anatomy.com/ (Blender file `Startup.blend`), CC BY-SA 4.0. Built on BodyParts3D (DBCLS). Its Latin names come from the file's `Translations` table (based on Terminologia Anatomica 2). Its definitions are from Wikipedia, CC BY-SA 3.0.
- The GLB files and the lists are made by the user from the Blender file with Blender 5.3 (scripts: `export_one.py`, `export_lexicon.py`, `glb-names.mjs` from the project history, and `scripts/blender/export_extra.py` in this project). They are not in the ZIP.
- Changes made when exporting (to be named when you share the model): collections exported separately, curves converted to meshes, modifiers applied, text labels and pins left out of the models, no compression. Joints are built from existing parts and the bone lists in `data/joint-bones.json` (own work). Body parts are assigned by the build with own rules (`scripts/lib/zanatomy.mjs`).
- Credit lines: "Z-Anatomy - The libre 3D atlas of anatomy, CC BY-SA 4.0"; "BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan"; "Wikipedia - CC-BY-SA 3.0".
- Possible non-commercial parts: kidney (CC BY-NC) and inner ear (CC BY-NC-SA), reported by a third party, not verified.

## BodyParts3D standalone set
The alternate set is exported from the existing BodyParts3D 4.0 OBJ archive. The skin mesh FJ2810 (Cutis) is exported separately to `skin.glb`; the original structure ID is retained. The export converts dimensions to metres, normalises the model to the common body coordinates, and converts/compresses meshes into GLB. The [DBCLS licence page](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) lists CC BY 4.0; retain the older CC BY-SA 2.1 Japan attribution and conditions where applicable. These meshes are not new clinical scans. Visual flashcards render the selected mesh in red with optional nearby existing geometry.

## Not used
open-anatomy-3d (CC BY 4.0) and Ecorche were used in earlier versions and are not part of this one.

## Terminology
Latin names follow the Z-Anatomy table; they are not checked against Terminologia Anatomica 2 here (UNVERIFIED).

## Text data (1.6.0)
**Anatomy Standard** (https://www.anatomystandard.com/), CC BY-NC 4.0, non-commercial: Latin and English term lists, page titles and captions, downloaded once at build time into `data/anatomy-standard.json`. No images or widgets.

## iPhone build
The iPhone app contains the same models and data as the PC build (bundled in the app). Capacitor (MIT) is installed by the build workflow and is not part of this ZIP.
