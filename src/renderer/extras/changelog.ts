// What is new in each version, shown in the app (Alt+W, the Extra menu, and once after an update). Newest first. Keep every line short and in plain words.
export interface Release { v: string; date: string; nl: string[]; en: string[] }

export const CHANGELOG: Release[] = [
  {
    v: '1.9.0', date: '2026-12-31',
    nl: [
      'Rustiger en consistenter uiterlijk: dezelfde lettergroottes, gelijke werkbalken en een duidelijker infopaneel.',
      'Visuele labstations, opgeslagen weergaven, structuren delen en studiegegevens exporteren.',
      'Regionale dissectie, bronnen bij spieren en routes van bloedvaten.',
      'Oriëntatiepunten verschijnen alleen bij de gekozen structuur. Op de telefoon zie je de naam als je op een punt tikt.',
    ],
    en: [
      'A calmer, more consistent look: the same text sizes, equal toolbars and a clearer info panel.',
      'Visual lab stations, saved views, sharing a structure and exporting your study data.',
      'Regional dissection, sources for muscles and routes of blood vessels.',
      'Landmark points only show for the selected structure. On the phone you see the name when you tap a point.',
    ],
  },
  {
    v: '1.8.6', date: '2026-12-29',
    nl: [
      'Verbeteringen aan menu’s en lijsten op de computer.',
      'Kleine foutherstellen.',
    ],
    en: [
      'Improvements to menus and lists on the computer.',
      'Small bug fixes.',
    ],
  },
  {
    v: '1.8.5', date: '2026-12-29',
    nl: [
      'Rustiger uiterlijk: effen vlakken, kleinere hoeken, lichtere schaduwen en nieuwe kleuren (licht, donker, OLED en warm licht).',
      'Lagenknop linksonder met een compacte lijst: oog voor aan of uit, een kleurstip en de doorzichtigheid pas bij selectie.',
      'Onderbalk met alleen iconen, gecentreerd tussen de panelen en met een vloeiende beweging.',
      'Draaien om het midden van het lichaam en een focusmodus (Shift+F).',
      'Cache wissen toont de echte grootte en de sneltoetsen staan per groep.',
    ],
    en: [
      'A calmer look: flat surfaces, smaller corners, lighter shadows and new colours (light, dark, OLED and warm light).',
      'Layer button at the bottom left with a compact list: an eye to show or hide, a colour dot and opacity only when selected.',
      'Icon-only bottom toolbar, centred between the panels and with a smooth glide.',
      'Rotate around the middle of the body, and a focus mode (Shift+F).',
      'Clear cache shows the real size and the shortcuts are grouped.',
    ],
  },
  {
    v: '1.8.4', date: '2026-12-28',
    nl: [
      'Veel kleinere modelbestanden: de BodyParts3D-modellen zijn ongeveer 80% kleiner, dus alles laadt sneller en kost minder data.',
      'Alles opslaan voor offline gebruik werkt weer en bewaart alleen het anatomiemodel dat je gebruikt.',
      'Study+: de toetsen en oefenkaarten gebruiken nu ook de spiergegevens (oorsprong, aanhechting, werking, innervatie).',
      'Telefoon: de knoppen Markeer in 3D en de namen in het infopaneel doen weer iets.',
    ],
    en: [
      'Much smaller model files: the BodyParts3D models are about 80% smaller, so everything loads faster and uses less data.',
      'Save everything for offline use works again and only keeps the anatomy model you use.',
      'Study+: the exams and practice cards now also use the muscle data (origin, insertion, action, innervation).',
      'Phone: the Mark in 3D buttons and the names in the info panel work again.',
    ],
  },
  {
    v: '1.8.3', date: '2026-12-27',
    nl: [
      'Beter voor iPad en andere tablets: grotere knoppen, geen zoom van de hele pagina, smallere zijpanelen als je het scherm rechtop houdt en een nette aanpassing na het draaien.',
      'Feedback of een klacht sturen kan nu: onder Over, en in het Extra-menu onder Hulp. Je ziet vooraf wat er wordt meegestuurd, en er gaat niets weg zonder dat je op Versturen drukt.',
      'De MRCS-notities werken nu net als de cursus: het model blijft zichtbaar en de gekozen structuur wordt netjes in beeld gebracht.',
      'Bij een quiz of flashcards verdwijnen de tabbladen en de laadbalk, zodat het model meer ruimte heeft. Bij de quiz blijft het infopaneel dicht, omdat daar de antwoorden in staan.',
      'De Windows-bestanden heten nu Vesalio-Setup en Vesalio-Portable, zonder extra woord in de naam.',
    ],
    en: [
      'Better for iPad and other tablets: bigger buttons, no zooming of the whole page, narrower side panels when you hold the screen upright and a neat adjustment after rotating.',
      'You can now send feedback or a complaint: under About, and in the Extra menu under Help. You see what is sent along beforehand, and nothing leaves until you press Send.',
      'The MRCS notes now work like the Course: the model stays visible and the chosen structure is brought neatly into view.',
      'During a quiz or flashcards the tabs and the loading bar disappear, so the model has more room. In the quiz the info panel stays closed, because the answers are in it.',
      'The Windows files are now called Vesalio-Setup and Vesalio-Portable, without an extra word in the name.',
    ],
  },
  {
    v: '1.8.2', date: '2026-12-27',
    nl: [
      'CT- en MRI-doorsneden zijn gekoppeld aan het 3D-model: een vlak toont de hoogte van de doorsnede en je kunt het model erboven wegsnijden. Bij de MRI-reeks met namen tik je op een structuur en zie je hoe die heet, met een oefenmodus.',
      'De CT-tab en de zenuwkaarten werken nu net als de cursus: het model blijft zichtbaar, de linkerpanelen sluiten en de gekozen zenuw wordt netjes in beeld gebracht.',
      'Kleinere modelbestanden (gecomprimeerd, behalve het skelet), zodat de lagen sneller laden.',
    ],
    en: [
      'CT and MRI slices are linked to the 3D model: a plane shows the height of the slice and you can cut away the model above it. In the MRI series with names you tap a structure to see what it is called, with a practice mode.',
      'The CT tab and the nerve maps now work like the Course: the model stays visible, the left panels close and the chosen nerve is brought neatly into view.',
      'Smaller model files (compressed, except the skeleton), so the layers load faster.',
    ],
  },
  {
    v: '1.8.1', date: '2026-12-26',
    nl: [
      'Miniaturen van regio’s en gebieden worden nu op een andere manier gemaakt en zijn weer zichtbaar.',
      'De website laadt de lagen niet meer allemaal vooraf: een laag laadt zodra je hem aanzet. Dat bespaart data. In Instellingen kun je het voorladen weer aanzetten.',
      'Kleinere modelbestanden (gecomprimeerd), behalve het skelet, zodat de lagen sneller laden.',
      'Rustiger starten op mobiele data, met Data Saver of op een trage verbinding.',
      'Pins achter het model worden gedimd of verborgen, naar keuze.',
      'Toetsenbordbediening van het 3D-model (pijltjes, + en −, Home), hoog contrast (Alt+H) en voorlezen van de gekozen structuur voor schermlezers.',
      'Website: een melding als je offline bent, alle modellen vooraf opslaan, opgeslagen modellen wissen (Alt+O) en nieuwe versies automatisch laden als jij dat toestaat.',
      'Bijwerken vanuit de Windows- en Android-app met jouw toestemming is voorbereid en werkt zodra die apps in een nieuwe versie uitkomen.',
    ],
    en: [
      'Thumbnails of regions and areas are now made in a different way and show up again.',
      'The website no longer loads all layers in advance: a layer loads when you switch it on. This saves data. You can turn the pre-loading on again in Settings.',
      'Smaller model files (compressed), except the skeleton, so the layers load faster.',
      'A calmer start on mobile data, with Data Saver or on a slow connection.',
      'Pins on the far side of the model are dimmed or hidden, as you choose.',
      'Keyboard control of the 3D model (arrows, + and −, Home), high contrast (Alt+H) and spoken announcements of the selected structure for screen readers.',
      'Website: a message when you are offline, save all models in advance, clear the saved models (Alt+O) and load new versions automatically if you allow it.',
      'Updating from the Windows and Android apps with your consent is prepared and works once those apps come out in a new version.',
    ],
  },
  {
    v: '1.8.0', date: '2026-12-26',
    nl: [
      'Wat is nieuw: deze lijst staat nu in de app (Alt+W of het Extra-menu).',
      'Op de computer opent de app met een overzicht van de sneltoetsen. Later weer openen kan met Alt+K.',
      'Gezichtspunt delen: kopieer met Alt+V een link naar precies wat je nu ziet.',
      'Eigen notities bij elke structuur, alleen op je eigen apparaat (Alt+N voor al je notities).',
      'Pins op het 3D-model met een eigen tekst (Alt+P).',
      'Meer anonieme gebruikscijfers om de app te verbeteren: welke onderdelen worden gebruikt, fouten en snelheid. Uitzetten kan bij Instellingen, Profiel.',
    ],
    en: [
      'What’s new: this list is now in the app (Alt+W or the Extra menu).',
      'On a computer the app opens with an overview of the keyboard shortcuts. Open it again with Alt+K.',
      'Share a viewpoint: Alt+V copies a link to exactly what you see now.',
      'Your own notes on every structure, on your own device only (Alt+N for all your notes).',
      'Pins on the 3D model with your own text (Alt+P).',
      'More anonymous usage numbers to improve the app: which parts are used, errors and speed. You can turn it off in Settings, Profile.',
    ],
  },
  {
    v: '1.7.3', date: '2026-12-26',
    nl: ['Bronvermelding van Anatomy Studio, 3D Slicer en TotalSegmentator, met de volledige licentieteksten bij Bronnen.'],
    en: ['Credits for Anatomy Studio, 3D Slicer and TotalSegmentator, with the full licence texts under Credits.'],
  },
  {
    v: '1.7.2', date: '2026-12-26',
    nl: ['De app begint in gemiddelde kwaliteit met alleen Latijnse namen. Aanpassen kan bij Instellingen.'],
    en: ['The app starts in medium quality with Latin names only. You can change this in Settings.'],
  },
  {
    v: '1.7.1', date: '2026-12-25',
    nl: ['Kleine verbeteringen en het nieuwe adres van de site.'],
    en: ['Small improvements and the new address of the site.'],
  },
];
