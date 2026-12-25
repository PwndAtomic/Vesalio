# Known model issues

The 3D anatomy in this atlas comes from [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), which builds on BodyParts3D. BodyParts3D started from MRI scans of one man, taken at 2 mm intervals, and was then refined by hand. It shows one body, and some parts are simplified, the wrong size or missing.

This page lists the problems you are most likely to notice or be misled by: parts that are missing, clearly the wrong size, or about 4 mm or more out of place. It is not complete.

[Changes to the model](MODEL_CHANGES.md) lists the parts we have added or corrected, with their smaller overlaps and which of their measurements are our estimates.

## Wrong size

We made these larger, but they are still not the published size. The original shapes come from the Z-Anatomy file, not from compressing the model for the web.

| Structure | In Z-Anatomy | In this atlas | Published average |
|---|---|---|---|
| Maxillary sinus, side wall | About 17 mm thick | About 6 mm thick, and up to 10 mm where the cheekbone joins | 2.3 to 4.6 mm, depending on height [1] |
| Masseter | 9 cm³ each side | 14 cm³ | 30 cm³ [2] |
| Medial pterygoid | 3 cm³ each side | 6 cm³ | 9 cm³ [2] |
| Lateral pterygoid | 1.4 cm³ each side | 4 cm³ | 10 cm³ [2] |

People vary, and the muscle averages come from only 12 young adults. The differences here are still too large to be normal variation alone. The muscles cannot grow further without swallowing the nerves and vessels around them, which are where Z-Anatomy put them.

These are off too:

- **Bile ducts:** narrower than published averages, like other vessels here.
- **Patellar ligament:** a little thin at its lower end. The patella sits low in this model, so the free part of the ligament is also shorter than usual.
- **Third molars:** all four are smaller than average, because the jaws are short.
- **Small bowel:** drawn 1.9 m long, shorter than the 3 m or so in life [3].

## Overlapping

We checked every pair of parts against each other. Many neighbours overlap by a few millimetres. The largest overlap left is in the abdomen:

- **Abdomen:** the loops of the small bowel run up to 7 mm into parts around them, such as the colon, the appendix and the greater omentum.

## Missing

- **Female reproductive organs:** the model is male.
- **Small parts of the ankle and toes:** the fibres of the inferior fibular retinaculum between the two fibularis tendons, the fascia that the upper band of the superior one ends in, and the pulleys of the toes.

## Tendons shown as muscle

Tendon is pale pink on 311 of the 483 muscle parts. Nearly all the others are red all over. Most of them have little visible tendon, or have it in many small slips that the model does not separate.

## Report a problem

Please [open an issue](https://github.com/musi27/live-anatomy-atlas/issues/new) with:

1. The name of the structure
2. What looks wrong
3. A link to the view (use **Share** in the atlas)
4. A source, if you have one

## Sources

1. Talo Yildirim T, et al. Maxillary sinus lateral wall thickness on cone-beam CT, measured at the first molar in 716 sinuses. *Med Princ Pract.* 2019;28(2):109–114. [doi:10.1159/000494325](https://doi.org/10.1159/000494325)
2. Ng HP, et al. Quantitative analysis of human masticatory muscles using magnetic resonance imaging. 12 adults aged 20 to 25. *Dentomaxillofac Radiol.* 2009;38(4):224–231. [doi:10.1259/dmfr/75198413](https://doi.org/10.1259/dmfr/75198413)
3. Wikipedia: [Small intestine](https://en.wikipedia.org/wiki/Small_intestine)
