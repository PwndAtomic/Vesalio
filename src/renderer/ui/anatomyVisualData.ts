// Original Vesalio study prompts; images are original third-party files, fetched only on demand.
// Source and license appear with every image. Never treat illustrative images as diagnostic.
export type VisualCategory = 'radiology' | 'sections' | 'dissection' | 'neuro';
export type VisualEntry = {id:string;category:VisualCategory;modality:string;file:string;author:string;license:string;title:[string,string];question:[string,string];answer:[string,string];structures:string[]};
export const VISUALS: VisualEntry[] = [
  {
    "id": "chest-pa",
    "category": "radiology",
    "modality": "X-ray",
    "file": "Normal posteroanterior (PA) chest radiograph (X-ray).jpg",
    "author": "Mikael Häggström",
    "license": "CC0 1.0",
    "title": [
      "Thorax · PA",
      "Chest · PA"
    ],
    "question": [
      "Welk bot vormt de voorste verbinding van de ribben?",
      "Which bone forms the anterior connection of the ribs?"
    ],
    "answer": [
      "Sternum, via de ribkraakbeenderen.",
      "Sternum, through the costal cartilages."
    ],
    "structures": [
      "sternum",
      "costa",
      "clavicula"
    ]
  },
  {
    "id": "chest-lateral",
    "category": "radiology",
    "modality": "X-ray",
    "file": "Normal lateral chest radiograph (X-ray).jpg",
    "author": "Mikael Häggström",
    "license": "CC0 1.0",
    "title": [
      "Thorax · lateraal",
      "Chest · lateral"
    ],
    "question": [
      "Welke structuren liggen posterieur in de thorax?",
      "Which bony structures lie posteriorly in the chest?"
    ],
    "answer": [
      "Thoracale wervels en de achterste delen van de ribben.",
      "Thoracic vertebrae and posterior portions of the ribs."
    ],
    "structures": [
      "vertebra thoracica",
      "sternum"
    ]
  },
  {
    "id": "wrist",
    "category": "radiology",
    "modality": "X-ray",
    "file": "X-ray of normal wrist by dorsoplantar projection.jpg",
    "author": "Mikael Häggström",
    "license": "CC0 1.0",
    "title": [
      "Pols · dorsoplantair",
      "Wrist · dorsoplantar"
    ],
    "question": [
      "Welke twee lange botten vormen de onderarm?",
      "Which two long bones form the forearm?"
    ],
    "answer": [
      "Radius en ulna.",
      "Radius and ulna."
    ],
    "structures": [
      "radius",
      "ulna",
      "os scaphoideum"
    ]
  },
  {
    "id": "knee",
    "category": "radiology",
    "modality": "X-ray",
    "file": "X-ray of a normal knee by lateral projection.jpg",
    "author": "Mikael Häggström",
    "license": "CC0 1.0",
    "title": [
      "Knie · lateraal",
      "Knee · lateral"
    ],
    "question": [
      "Welk sesambeen ligt voor het kniegewricht?",
      "Which sesamoid bone lies anterior to the knee joint?"
    ],
    "answer": [
      "Patella.",
      "Patella."
    ],
    "structures": [
      "patella",
      "femur",
      "tibia"
    ]
  },
  {
    "id": "ankle",
    "category": "radiology",
    "modality": "X-ray",
    "file": "X-ray of normal ankle - lateral.jpg",
    "author": "Mikael Häggström",
    "license": "CC0 1.0",
    "title": [
      "Enkel · lateraal",
      "Ankle · lateral"
    ],
    "question": [
      "Welk tarsaal bot articuleert met de tibia?",
      "Which tarsal bone articulates with the tibia?"
    ],
    "answer": [
      "Talus.",
      "Talus."
    ],
    "structures": [
      "talus",
      "tibia",
      "calcaneus"
    ]
  },
  {
    "id": "ct-abdomen",
    "category": "radiology",
    "modality": "CT",
    "file": "CT Scan General Illustration Upper Abdomen.jpg",
    "author": "Ptrump16",
    "license": "CC BY-SA 4.0",
    "title": [
      "Bovenbuik · CT",
      "Upper abdomen · CT"
    ],
    "question": [
      "Welke organen liggen grotendeels in de bovenbuik?",
      "Which organs are predominantly in the upper abdomen?"
    ],
    "answer": [
      "Lever, maag, milt en pancreas.",
      "Liver, stomach, spleen and pancreas."
    ],
    "structures": [
      "hepar",
      "gaster",
      "splen",
      "pancreas"
    ]
  },
  {
    "id": "ct-stone",
    "category": "radiology",
    "modality": "CT",
    "file": "KidneyStone.JPG",
    "author": "James Heilman, MD",
    "license": "CC BY-SA 3.0",
    "title": [
      "Uretersteen · CT",
      "Ureteric stone · CT"
    ],
    "question": [
      "Welke buis vervoert urine van nier naar blaas?",
      "Which tube carries urine from kidney to bladder?"
    ],
    "answer": [
      "Ureter. De bron markeert een steen met een pijl.",
      "Ureter. The source indicates a stone with an arrow."
    ],
    "structures": [
      "ureter",
      "ren",
      "vesica urinaria"
    ]
  },
  {
    "id": "mri-t2",
    "category": "radiology",
    "modality": "MRI",
    "file": "Brain-T2-axial.png",
    "author": "Sean Novak",
    "license": "CC BY-SA 4.0",
    "title": [
      "Hersenen · axiale T2",
      "Brain · axial T2"
    ],
    "question": [
      "Hoe heet het vocht in de ventrikels?",
      "What is the fluid within the ventricles called?"
    ],
    "answer": [
      "Liquor cerebrospinalis.",
      "Cerebrospinal fluid."
    ],
    "structures": [
      "ventriculus lateralis",
      "cerebrum"
    ]
  },
  {
    "id": "mri-t1",
    "category": "radiology",
    "modality": "MRI",
    "file": "MRI Brain T1 Axial (7).jpg",
    "author": "511KeV",
    "license": "CC BY-SA 4.0",
    "title": [
      "Hersenen · axiale T1",
      "Brain · axial T1"
    ],
    "question": [
      "In welk vlak wordt een axiale doorsnede gemaakt?",
      "In which plane is an axial section acquired?"
    ],
    "answer": [
      "Transversaal: boven en onder worden gescheiden.",
      "Transverse: separates superior and inferior portions."
    ],
    "structures": [
      "cerebrum",
      "cerebellum"
    ]
  },
  {
    "id": "vhm-abd",
    "category": "sections",
    "modality": "Cryosection",
    "file": "NLM Visible Human Project - section through the abdomen of a human male.jpg",
    "author": "National Library of Medicine / Visible Human Project",
    "license": "US public domain",
    "title": [
      "Man · abdominale cryosectie",
      "Male · abdominal cryosection"
    ],
    "question": [
      "Welke oriëntatie heeft een horizontale lichaamsdoorsnede?",
      "What is the orientation of a horizontal body section?"
    ],
    "answer": [
      "Transversaal.",
      "Transverse."
    ],
    "structures": [
      "vertebra lumbalis",
      "hepar"
    ]
  },
  {
    "id": "vhm-head",
    "category": "sections",
    "modality": "Cryosection",
    "file": "NLM Visible Human Project - Section through the head of a human male.jpg",
    "author": "National Library of Medicine / Visible Human Project",
    "license": "US public domain",
    "title": [
      "Man · hoofd",
      "Male · head"
    ],
    "question": [
      "Welke structuur omgeeft het hersenweefsel benig?",
      "Which bony structure surrounds brain tissue?"
    ],
    "answer": [
      "Cranium.",
      "Cranium."
    ],
    "structures": [
      "cranium",
      "cerebrum"
    ]
  },
  {
    "id": "vhf-head",
    "category": "sections",
    "modality": "Cryosection",
    "file": "Visible Human head slice.jpg",
    "author": "National Library of Medicine / Visible Human Project; Looie496 (modification)",
    "license": "US public domain",
    "title": [
      "Vrouw · hoofd",
      "Female · head"
    ],
    "question": [
      "Welke weefsels liggen in de hersenschors en daaronder?",
      "Which tissues form the cerebral cortex and underlying tissue?"
    ],
    "answer": [
      "Grijze stof in de cortex; onderliggende witte stof.",
      "Grey matter in the cortex; underlying white matter."
    ],
    "structures": [
      "cerebrum"
    ]
  },
  {
    "id": "plexus",
    "category": "dissection",
    "modality": "Dissection",
    "file": "PLEXUS BRACHIALIS.jpg",
    "author": "Anatomist90",
    "license": "CC BY-SA 3.0",
    "title": [
      "Plexus brachialis",
      "Brachial plexus"
    ],
    "question": [
      "Welke wortels vormen meestal de plexus brachialis?",
      "Which roots usually form the brachial plexus?"
    ],
    "answer": [
      "C5–T1.",
      "C5–T1."
    ],
    "structures": [
      "plexus brachialis",
      "nervus medianus",
      "nervus ulnaris"
    ]
  },
  {
    "id": "brachial",
    "category": "dissection",
    "modality": "Dissection",
    "file": "Brachial region.jpg",
    "author": "Anatomist90",
    "license": "CC BY-SA 3.0",
    "title": [
      "Bovenarm",
      "Upper arm"
    ],
    "question": [
      "Welke zenuw verzorgt de voornaamste innervatie van de voorste bovenarmspieren?",
      "Which nerve mainly innervates the anterior arm muscles?"
    ],
    "answer": [
      "Nervus musculocutaneus.",
      "Musculocutaneous nerve."
    ],
    "structures": [
      "musculus biceps brachii",
      "nervus musculocutaneus",
      "humerus"
    ]
  },
  {
    "id": "derm-m",
    "category": "neuro",
    "modality": "Dermatomes",
    "file": "Dermatomes labeled, male front-back 3d-shaded.svg",
    "author": "Goran_tek-en; anatomical input Rob Hurt",
    "license": "CC BY-SA 4.0",
    "title": [
      "Dermatomen · man",
      "Dermatomes · male"
    ],
    "question": [
      "Welke wortel hoort bij het sensibele herkenningspunt op de duim?",
      "Which root is associated with the sensory landmark on the thumb?"
    ],
    "answer": [
      "C6. Huidgebieden overlappen.",
      "C6. Skin territories overlap."
    ],
    "structures": [
      "medulla spinalis"
    ]
  },
  {
    "id": "derm-f",
    "category": "neuro",
    "modality": "Dermatomes",
    "file": "Dermatomes labeled, female front-back 3d-shaded.svg",
    "author": "Goran_tek-en; anatomical input Rob Hurt",
    "license": "CC BY-SA 4.0",
    "title": [
      "Dermatomen · vrouw",
      "Dermatomes · female"
    ],
    "question": [
      "Welk wortelniveau wordt meestal met de navel geassocieerd?",
      "Which root level is usually associated with the umbilicus?"
    ],
    "answer": [
      "T10.",
      "T10."
    ],
    "structures": [
      "medulla spinalis"
    ]
  },
  {
    "id": "cst",
    "category": "neuro",
    "modality": "Pathways",
    "file": "202105 Corticospinal tract.svg",
    "author": "DataBase Center for Life Science (DBCLS)",
    "license": "CC BY 4.0",
    "title": [
      "Tractus corticospinalis",
      "Corticospinal tract"
    ],
    "question": [
      "Is deze baan vooral stijgend of dalend?",
      "Is this tract primarily ascending or descending?"
    ],
    "answer": [
      "Dalend; speelt een rol bij willekeurige beweging.",
      "Descending; involved in voluntary movement."
    ],
    "structures": [
      "medulla spinalis",
      "medulla oblongata"
    ]
  },
  {
    "id": "vestib",
    "category": "neuro",
    "modality": "Pathways",
    "file": "202105 Vestibulsospinal tract.svg",
    "author": "DataBase Center for Life Science (DBCLS)",
    "license": "CC BY 4.0",
    "title": [
      "Tractus vestibulospinalis",
      "Vestibulospinal tract"
    ],
    "question": [
      "Met welke functies is deze baan verbonden?",
      "Which functions is this tract associated with?"
    ],
    "answer": [
      "Houding en evenwicht.",
      "Posture and balance."
    ],
    "structures": [
      "medulla spinalis",
      "pons"
    ]
  },
  {
    "id": "cord",
    "category": "neuro",
    "modality": "Pathways",
    "file": "Spinal Cord Sectional Anatomy.png",
    "author": "BruceBlaus",
    "license": "CC BY-SA 4.0",
    "title": [
      "Doorsnede ruggenmerg",
      "Spinal cord section"
    ],
    "question": [
      "Waar bevindt de grijze stof zich in het ruggenmerg?",
      "Where is grey matter in the spinal cord?"
    ],
    "answer": [
      "Centraal, omgeven door witte stof.",
      "Centrally, surrounded by white matter."
    ],
    "structures": [
      "medulla spinalis"
    ]
  },
  {
    "id": "spinothalamic",
    "category": "neuro",
    "modality": "Pathways",
    "file": "Signaling spinal cord.png",
    "author": "Bettina Guebeli",
    "license": "CC BY-SA 4.0",
    "title": [
      "Spinothalamische baan",
      "Spinothalamic pathway"
    ],
    "question": [
      "Welke zintuigmodaliteiten worden vooral langs deze baan geleid?",
      "Which sensory modalities are primarily carried by this pathway?"
    ],
    "answer": [
      "Pijn en temperatuur.",
      "Pain and temperature."
    ],
    "structures": [
      "medulla spinalis",
      "thalamus"
    ]
  }
];
export const sourceUrl = (file:string) => 'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'));
const HASH:Record<string,string> = {"Normal posteroanterior (PA) chest radiograph (X-ray).jpg":"a1","Normal lateral chest radiograph (X-ray).jpg":"8f","X-ray of normal wrist by dorsoplantar projection.jpg":"b2","X-ray of a normal knee by lateral projection.jpg":"09","X-ray of normal ankle - lateral.jpg":"02","CT Scan General Illustration Upper Abdomen.jpg":"7f","KidneyStone.JPG":"5f","Brain-T2-axial.png":"de","MRI Brain T1 Axial (7).jpg":"78","NLM Visible Human Project - section through the abdomen of a human male.jpg":"d7","NLM Visible Human Project - Section through the head of a human male.jpg":"9a","Visible Human head slice.jpg":"de","PLEXUS BRACHIALIS.jpg":"5d","Brachial region.jpg":"9a","Dermatomes labeled, male front-back 3d-shaded.svg":"4c","Dermatomes labeled, female front-back 3d-shaded.svg":"55","202105 Corticospinal tract.svg":"48","202105 Vestibulsospinal tract.svg":"61","Spinal Cord Sectional Anatomy.png":"ad","Signaling spinal cord.png":"62"};
export const imageUrl = (file:string) => HASH[file] ? 'https://upload.wikimedia.org/wikipedia/commons/'+HASH[file]![0]+'/'+HASH[file]+'/'+encodeURIComponent(file.replace(/ /g,'_')) : 'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file.replace(/ /g,'_'));
export const licenseUrl = (license:string) => license === 'CC0 1.0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : license === 'US public domain' ? 'https://www.nlm.nih.gov/databases/download/vhp.html' : 'https://creativecommons.org/licenses/'+(license.includes('BY-SA')?'by-sa':'by')+'/'+(license.endsWith('3.0')?'3.0':'4.0')+'/';
