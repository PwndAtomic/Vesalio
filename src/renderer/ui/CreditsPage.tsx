// Credits and licences: every source in Vesalio, grouped by type, each with its author, a link to the source and a link to its licence.
// Shown in the About window (tab Credits) of the iPhone app, the Android app and the website. Summary of NOTICE.md and CREDITS.json; not legal advice.
import type { Lang } from '../i18n';

interface Item { title: string; url: string; author: string; licence: string; licenceUrl: string; usedFor: string; note?: string }
interface Group { id: string; title: string; intro?: string; items: Item[] }

const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';
const CC_BY_SA_3 = 'https://creativecommons.org/licenses/by-sa/3.0/';
const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/';
const CC_BY_NC_4 = 'https://creativecommons.org/licenses/by-nc/4.0/';
const MIT = 'https://opensource.org/license/mit';
const OFL = 'https://openfontlicense.org/';

function groups(nl: boolean): Group[] {
  const x = (a: string, b: string): string => (nl ? a : b);
  return [
    {
      id: 'models', title: x('3D-modellen', '3D models'), items: [
        { title: 'Z-Anatomy – The libre 3D atlas of anatomy', url: 'https://www.z-anatomy.com/', author: 'Lluis Vinent Juanico and the Z-Anatomy contributors', licence: 'CC BY-SA 4.0', licenceUrl: CC_BY_SA_4,
          usedFor: x('Alle lagen: de 3D-modellen, de Latijnse namen en de plaatsen van de oriëntatiepunten.', 'All layers: the 3D models, the Latin names and the landmark positions.'),
          note: x('Aangepast: per lichaamssysteem als GLB-bestanden geëxporteerd, krommen omgezet naar meshes, modifiers toegepast; tekstlabels en pins weggelaten (de pins geven de plaats van de oriëntatiepunten).', 'Adapted: exported as one GLB file per body system, curves converted to meshes, modifiers applied; text labels and pins left out (the pins give the landmark positions).') },
        { title: 'BodyParts3D', url: 'https://lifesciencedb.jp/bp3d/', author: 'Database Center for Life Science (DBCLS), Japan', licence: 'CC BY-SA 2.1 Japan', licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.1/jp/',
          usedFor: x('De meeste bot-, spier-, vat- en orgaanmeshes in Z-Anatomy, en het aparte BodyParts3D-model.', 'Most bone, muscle, vessel and organ meshes inside Z-Anatomy, and the separate BodyParts3D model.'),
          note: x('De uitgever noemt BodyParts3D nu CC BY 4.0; oudere bestanden dragen CC BY-SA 2.1 Japan. Hier staat de strengere vermelding.', 'The publisher now lists BodyParts3D as CC BY 4.0; older files carry CC BY-SA 2.1 Japan. The stricter credit is shown here.') },
      ],
    },
    {
      id: 'text', title: x('Teksten en plaatjes', 'Text and pictures'), items: [
        { title: 'Wikipedia', url: 'https://www.wikipedia.org/', author: 'Wikipedia contributors', licence: 'CC BY-SA 3.0', licenceUrl: CC_BY_SA_3,
          usedFor: x('De korte beschrijvingen van structuren (eerste alinea, ingekort, via de definities in het Z-Anatomy-bestand).', 'The short descriptions of structures (first paragraph, shortened, through the definitions in the Z-Anatomy file).'),
          note: x('De auteurs van elk artikel staan in de geschiedenis van dat artikel.', 'The authors of each article are listed in its history.') },
        { title: 'Anatomy Standard', url: 'https://www.anatomystandard.com/', author: 'Jānis Šavlovskis and Kristaps Raits', licence: 'CC BY-NC 4.0 (non-commercial)', licenceUrl: CC_BY_NC_4,
          usedFor: x('Het onderdeel Anatomy Standard: pagina’s, plaatjes, termen en bijschriften.', 'The Anatomy Standard section: pages, pictures, terms and captions.'),
          note: x('Alleen voor niet-commercieel gebruik. De pagina’s en plaatjes staan in de aparte gegevensrepo osteoatlas-anatomystandard. Gescheiden gehouden van de eigen 3D-atlas. De vermelde licentie komt uit CREDITS.md en is niet onafhankelijk gecontroleerd.', 'Non-commercial use only. The pages and pictures are in the separate data repository osteoatlas-anatomystandard. Kept apart from the app’s own 3D atlas. The licence is as stated in CREDITS.md and was not independently verified.') },
      ],
    },
    {
      id: 'course', title: x('Cursus, CT en oor (Anatomy Studio)', 'Course, CT and ear (Anatomy Studio)'),
      intro: x('Bron: Anatomy Studio (github.com/anaba5is/anatomy-studio). De licenties zijn overgenomen zoals het project ze noemt en niet bij de oorspronkelijke bronnen gecontroleerd. De Nederlandse cursustekst is voor deze app vertaald en herschreven en niet door een docent nagekeken.', 'Source: Anatomy Studio (github.com/anaba5is/anatomy-studio). The licences are repeated as the project lists them and were not checked at the original sources. The Dutch course text was translated and rewritten for this app and has not been reviewed by a teacher.'),
      items: [
        { title: 'Anatomy Studio', url: 'https://github.com/anaba5is/anatomy-studio', author: 'anaba5is', licence: 'MIT', licenceUrl: MIT, usedFor: x('De labs van de Cursus, de CT-doorsneden en het oormodel.', 'The labs of the Course, the CT slices and the ear model.') },
        { title: 'BodyParts3D 4.0, Human Reference Atlas, Andreassen, BoneHub, TotalSegmentator', url: 'https://github.com/anaba5is/anatomy-studio', author: 'as listed by Anatomy Studio', licence: 'CC BY 4.0', licenceUrl: CC_BY_4, usedFor: x('Modellen en gegevens achter de labs.', 'Models and data behind the labs.') },
        { title: 'CT images: 3D Slicer sample data, Visible Human', url: 'https://github.com/Slicer/Slicer/blob/main/License.txt', author: '3D Slicer; U.S. National Library of Medicine', licence: 'BSD-style; NLM terms of use', licenceUrl: 'https://github.com/Slicer/Slicer/blob/main/License.txt', usedFor: x('CT-doorsneden.', 'CT slices.') },
      ],
    },
    {
      id: 'notes', title: x('Notities en zenuwkaarten (Live Anatomy Atlas)', 'Notes and nerve maps (Live Anatomy Atlas)'),
      intro: x('Alleen gegevens en teksten zijn overgenomen, geen programmacode. De notities zijn door hun makers als concept gemarkeerd en niet nagekeken. Het project noemt geen aparte licentie voor de notitieteksten; ze worden hier behandeld als gedekt door de licenties van het project.', 'Only data and texts were taken, no program code. The notes are marked as draft by their authors and have not been reviewed. The project gives no separate licence for the note texts; they are treated here as covered by the project’s licences.'),
      items: [
        { title: 'Live Anatomy Atlas', url: 'https://github.com/musi27/live-anatomy-atlas', author: 'musi27', licence: 'GPL-3.0-or-later or CC BY-SA 4.0 (code); CC BY-SA 4.0, CC BY 4.0, CC BY-SA 3.0 (models and data)', licenceUrl: CC_BY_SA_4, usedFor: x('Structuurnotities en gegevens van de zenuwkaarten.', 'Structure notes and the data of the nerve maps.') },
      ],
    },
    {
      id: 'code', title: x('Code en lettertypen', 'Code and fonts'), items: [
        { title: 'three.js', url: 'https://threejs.org/', author: 'three.js authors', licence: 'MIT', licenceUrl: 'https://github.com/mrdoob/three.js/blob/dev/LICENSE', usedFor: x('3D-weergave.', '3D rendering.') },
        { title: 'React and React DOM', url: 'https://react.dev/', author: 'Meta Platforms, Inc. and affiliates', licence: 'MIT', licenceUrl: 'https://github.com/facebook/react/blob/main/LICENSE', usedFor: x('Gebruikersinterface.', 'User interface.') },
        { title: 'Capacitor', url: 'https://capacitorjs.com/', author: 'Ionic and contributors', licence: 'MIT', licenceUrl: MIT, usedFor: x('De iPhone- en Android-app.', 'The iPhone and Android apps.') },
        { title: 'Electron (with Chromium and Node.js)', url: 'https://www.electronjs.org/', author: 'OpenJS Foundation, GitHub and contributors', licence: 'MIT, plus the licences of Chromium and its components', licenceUrl: 'https://github.com/electron/electron/blob/main/LICENSE', usedFor: x('De Windows-versie.', 'The Windows version.') },
        { title: 'Inter (via Fontsource)', url: 'https://rsms.me/inter/', author: 'The Inter Project Authors (Rasmus Andersson)', licence: 'SIL Open Font License 1.1', licenceUrl: OFL, usedFor: x('Tekst in de gebruikersinterface.', 'User interface text.') },
      ],
    },
  ];
}

function Link({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
}

export function CreditsPage({ lang }: { lang: Lang }) {
  const nl = lang === 'nl';
  const x = (a: string, b: string): string => (nl ? a : b);
  return (
    <div className="about-body credits-page">
      <h4>{x('Bronnen en licenties', 'Credits and licences')}</h4>
      <p>{x('Alles in Vesalio dat van elders komt staat hier, met de maker, een link naar de bron en een link naar de licentie. De modellen, teksten en plaatjes behouden hun eigen licentie en mogen onder die voorwaarden worden hergebruikt, met de vermelding die erbij hoort. De 3D-modellen zijn bewerkt uit Z-Anatomy en worden gedeeld onder CC BY-SA 4.0, zoals die licentie vraagt.', 'Everything in Vesalio that comes from somewhere else is listed here, with its author, a link to the source and a link to its licence. The models, texts and pictures keep their own licences and can be reused under those terms, with the credit that goes with each one. The 3D models are adapted from Z-Anatomy and are shared under CC BY-SA 4.0, as that licence requires.')}</p>
      <p><strong>{x('De eigen code van Vesalio', 'Vesalio’s own code')}</strong> {x('is MIT-gelicentieerd en staat in de repo', 'is MIT licensed and is in the repository')} <Link href="https://github.com/PwndAtomic/Vesalio-Old">github.com/PwndAtomic/Vesalio-Old</Link> ({x('door', 'by')} PwndAtomic). {x('Dat geldt alleen voor de code; modellen, gegevens, teksten en plaatjes houden hun eigen licentie.', 'This covers the code only; models, data, texts and pictures keep their own licences.')}</p>
      {groups(nl).map((g) => (
        <section key={g.id}>
          <h4>{g.title}</h4>
          {g.intro && <p className="muted small">{g.intro}</p>}
          <ul className="credit-list">
            {g.items.map((e) => (
              <li key={e.title} className="credit">
                <div className="credit-head"><strong><Link href={e.url}>{e.title}</Link></strong> <span className="tag"><Link href={e.licenceUrl}>{e.licence}</Link></span></div>
                <dl className="credit-meta">
                  <dt>{x('Maker', 'Author')}</dt><dd>{e.author}</dd>
                  <dt>{x('Gebruikt voor', 'Used for')}</dt><dd>{e.usedFor}</dd>
                </dl>
                {e.note && <p className="credit-attr">{e.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h4>{x('Bekende hiaten', 'Known gaps')}</h4>
      <p>{x('Een derde partij meldt dat twee delen van de Z-Anatomy-gegevens niet-commercieel zijn (nier: CC BY-NC; binnenoor: CC BY-NC-SA). Dat is niet gecontroleerd. De Latijnse namen volgen de Terminologia Anatomica (TA2) voor zover nagegaan; ze zijn niet met het officiële TA2-bestand vergeleken en dat bestand zit niet in de app.', 'A third party reports two parts of the Z-Anatomy data as non-commercial (kidney: CC BY-NC; inner ear: CC BY-NC-SA). This has not been verified. The Latin names follow Terminologia Anatomica (TA2) as far as could be checked; they were not compared with the official TA2 file, and that file is not in the app.')}</p>
      <p className="muted small">{x('Alleen om te leren, niet voor klinisch gebruik. Dit is een samenvatting en geen juridisch advies; sommige gegevens komen van de projecten zelf en zijn niet onafhankelijk gecontroleerd.', 'For learning only, not clinical use. This is a summary and not legal advice; some statements come from the projects themselves and were not independently checked.')}</p>
      <p><Link href="https://github.com/PwndAtomic/Vesalio-Old/issues/new?title=Mistake%20in%20Credits%20and%20licences">{x('Fout of ontbrekende vermelding melden', 'Report a mistake or a missing credit')}</Link></p>
      <p className="made-by">{x('Gemaakt door', 'Made by')} <a href="https://github.com/PwndAtomic/Vesalio-Old" target="_blank" rel="noreferrer">PwndAtomic</a> {'·'} {x('Met', 'Made with')} <span className="heart" role="img" aria-label={x('hart', 'heart')}>{'♥'}</span> {x('gemaakt in Poonch', 'in Poonch')}</p>
    </div>
  );
}
