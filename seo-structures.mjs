// Curated educational guides. Each row has an exact model source name, a stable slug,
// bilingual names, and original orientation instructions; no generated clinical claims.
// Pages are published only when the corresponding structure exists in the deployed data.
import fs from 'node:fs';
import path from 'node:path';

const rows = [
  // layer, model source name, slug, EN name, NL name, region, EN orientation, NL orientation, EN study task, NL study task
  ['skeleton','Clavicle','clavicle','Clavicle','Sleutelbeen','upper-limb','The clavicle is the curved bone between the sternum and scapula.','De clavicula is het gebogen bot tussen het borstbeen en het schouderblad.','Compare the medial and lateral ends and locate the shoulder connection.','Vergelijk het mediale en laterale uiteinde en zoek de verbinding met de schouder.'],
  ['skeleton','Scapula','scapula','Scapula','Schouderblad','upper-limb','The scapula lies behind the rib cage and forms part of the shoulder girdle.','De scapula ligt achter de ribbenkast en maakt deel uit van de schoudergordel.','Identify the spine, acromion and glenoid region in posterior and lateral views.','Identificeer de spina, het acromion en de glenoïdale regio in achter- en zijaanzicht.'],
  ['skeleton','Humerus','humerus','Humerus','Opperarmbeen','upper-limb','The humerus extends from the shoulder to the elbow.','De humerus loopt van de schouder tot de elleboog.','Compare the rounded proximal head with the distal joint surface.','Vergelijk de ronde proximale kop met het distale gewrichtsoppervlak.'],
  ['skeleton','Radius','radius','Radius','Spaakbeen','upper-limb','The radius is the forearm bone on the thumb side in anatomical position.','De radius is het onderarmbot aan de duimzijde in anatomische houding.','Locate the head near the elbow and the broad distal end near the wrist.','Zoek de kop bij de elleboog en het brede distale uiteinde bij de pols.'],
  ['skeleton','Ulna','ulna','Ulna','Ellepijp','upper-limb','The ulna is the forearm bone on the little-finger side in anatomical position.','De ulna is het onderarmbot aan de pinkzijde in anatomische houding.','Identify the olecranon and compare the ulna with the radius.','Identificeer het olecranon en vergelijk de ulna met de radius.'],
  ['skeleton','Scaphoid bone','scaphoid','Scaphoid bone','Os scaphoideum','upper-limb','The scaphoid is one of the carpal bones on the radial side of the wrist.','Het os scaphoideum is een handwortelbeentje aan de radiale zijde van de pols.','Isolate it and locate it relative to the radius and lunate.','Isoleer het en lokaliseer het ten opzichte van de radius en het os lunatum.'],
  ['skeleton','Lunate bone','lunate','Lunate bone','Os lunatum','upper-limb','The lunate belongs to the proximal row of carpal bones.','Het os lunatum behoort tot de proximale rij handwortelbeentjes.','Compare its position with the scaphoid and triquetrum.','Vergelijk de ligging met het os scaphoideum en os triquetrum.'],
  ['skeleton','Capitate bone','capitate','Capitate bone','Os capitatum','upper-limb','The capitate is a central bone of the distal carpal row.','Het os capitatum ligt centraal in de distale rij handwortelbeentjes.','Find it between the proximal wrist bones and the metacarpal bases.','Zoek het tussen de proximale handwortelbeentjes en de bases van de middenhandsbeentjes.'],
  ['skeleton','Femur','femur','Femur','Dijbeen','lower-limb','The femur connects the hip region to the knee region.','De femur verbindt de heupregio met de knieregio.','Rotate from the femoral head and neck to the distal condyles.','Draai van de femurkop en -hals naar de distale condyli.'],
  ['skeleton','Patella','patella','Patella','Knieschijf','lower-limb','The patella sits at the front of the knee within the extensor mechanism.','De patella ligt aan de voorzijde van de knie in het strekapparaat.','Compare its anterior surface and posterior articular surface.','Vergelijk het vooroppervlak met het achterste gewrichtsoppervlak.'],
  ['skeleton','Tibia','tibia','Tibia','Scheenbeen','lower-limb','The tibia is the larger medial bone of the leg between the knee and ankle.','De tibia is het grotere mediale bot van het onderbeen tussen knie en enkel.','Find the tibial plateau and the medial malleolus.','Zoek het tibiaplateau en de mediale malleolus.'],
  ['skeleton','Fibula','fibula','Fibula','Kuitbeen','lower-limb','The fibula lies lateral to the tibia and extends to the lateral ankle.','De fibula ligt lateraal van de tibia en loopt tot de laterale enkel.','Compare the fibular head with the lateral malleolus.','Vergelijk de fibulakop met de laterale malleolus.'],
  ['skeleton','Talus','talus','Talus','Sprongbeen','lower-limb','The talus sits between the lower leg and hindfoot.','De talus ligt tussen het onderbeen en de achtervoet.','Rotate the ankle view and locate the talus above the calcaneus.','Draai het enkelaanzicht en zoek de talus boven de calcaneus.'],
  ['skeleton','Calcaneus','calcaneus','Calcaneus','Hielbeen','lower-limb','The calcaneus forms the bony heel and lies below the talus.','De calcaneus vormt de benige hiel en ligt onder de talus.','Inspect its posterior prominence and relation to the talus.','Bekijk het achterste uitsteeksel en de relatie met de talus.'],
  ['skeleton','Hip bone','hip-bone','Hip bone','Heupbeen','lower-limb','The hip bone forms one side of the bony pelvis.','Het heupbeen vormt één zijde van het benige bekken.','Find the acetabulum and obturator foramen in a lateral view.','Zoek het acetabulum en foramen obturatum in zijaanzicht.'],
  ['skeleton','Navicular bone','navicular','Navicular bone','Scheepvormig voetwortelbeen','lower-limb','The navicular is a tarsal bone in the medial midfoot.','Het os naviculare is een voetwortelbeen in de mediale middenvoet.','Locate it between the talus and cuneiform region.','Lokaliseer het tussen de talus en de wigvormige voetwortelbeentjes.'],
  ['skeleton','Cuboid bone','cuboid','Cuboid bone','Os cuboideum','lower-limb','The cuboid lies in the lateral midfoot.','Het os cuboideum ligt in de laterale middenvoet.','Compare the lateral column of the foot with the medial navicular region.','Vergelijk de laterale voetkolom met de mediale regio van het os naviculare.'],
  ['skeleton','Atlas (C1)','atlas-c1','Atlas (C1)','Atlas (C1)','head-neck','The atlas is the first cervical vertebra directly below the skull.','De atlas is de eerste halswervel direct onder de schedel.','Look at its ring shape from above and compare it with C2.','Bekijk de ringvorm van bovenaf en vergelijk deze met C2.'],
  ['skeleton','Axis (C2)','axis-c2','Axis (C2)','Axis (C2)','head-neck','The axis is the second cervical vertebra.','De axis is de tweede halswervel.','Find the dens and orient it relative to the atlas.','Zoek de dens en oriënteer deze ten opzichte van de atlas.'],
  ['skeleton','Mandible','mandible','Mandible','Onderkaak','head-neck','The mandible forms the lower jaw.','De mandibula vormt de onderkaak.','Distinguish its body and ramus, then locate the condylar region.','Onderscheid corpus en ramus en lokaliseer daarna de condylaire regio.'],
  ['skeleton','Maxilla','maxilla','Maxilla','Bovenkaak','head-neck','The maxilla contributes to the upper jaw, orbit and nasal region.','De maxilla draagt bij aan de bovenkaak, oogkas en neusregio.','Inspect the model from the front and below to understand its extent.','Bekijk het model van voren en van onderen om de omvang te begrijpen.'],
  ['skeleton','Frontal bone','frontal-bone','Frontal bone','Voorhoofdsbeen','head-neck','The frontal bone forms the forehead and part of the orbital roof.','Het os frontale vormt het voorhoofd en een deel van het oogkasdak.','Compare the outer forehead with the inferior orbital surface.','Vergelijk het buitenste voorhoofd met het onderste orbitale oppervlak.'],
  ['skeleton','Occipital bone','occipital-bone','Occipital bone','Achterhoofdsbeen','head-neck','The occipital bone forms the posterior and inferior part of the skull.','Het os occipitale vormt het achterste en onderste deel van de schedel.','Rotate underneath the skull to identify the foramen magnum region.','Draai onder de schedel om de regio van het foramen magnum te herkennen.'],
  ['skeleton','Temporal bone','temporal-bone','Temporal bone','Slaapbeen','head-neck','The temporal bone contributes to the lateral skull and cranial base.','Het os temporale draagt bij aan de laterale schedel en schedelbasis.','Compare its external surface with the region of the mandibular joint.','Vergelijk het buitenoppervlak met de regio van het kaakgewricht.'],
  ['skeleton','Sphenoid bone','sphenoid-bone','Sphenoid bone','Wiggenbeen','head-neck','The sphenoid is a central bone of the cranial base.','Het os sphenoidale is een centraal bot van de schedelbasis.','Isolate it and inspect its central body and wing-like regions.','Isoleer het en bekijk het centrale corpus en de vleugelvormige regio’s.'],
  ['skeleton','Hyoid bone','hyoid-bone','Hyoid bone','Tongbeen','head-neck','The hyoid is a small bone in the anterior neck below the mandible.','Het os hyoideum is een klein bot in de voorste hals onder de onderkaak.','Compare its position with the mandible and laryngeal region.','Vergelijk de ligging met de mandibula en laryngeale regio.'],
  ['skeleton','Sacrum','sacrum','Sacrum','Heiligbeen','trunk','The sacrum lies at the base of the vertebral column between the hip bones.','Het os sacrum ligt aan de basis van de wervelkolom tussen de heupbeenderen.','Compare its anterior and posterior surfaces and their openings.','Vergelijk de voor- en achteroppervlakken en hun openingen.'],
  ['skeleton','First rib','first-rib','First rib','Eerste rib','trunk','The first rib is the uppermost rib of the thoracic cage.','De eerste rib is de bovenste rib van de borstkas.','Locate it below the clavicle and compare its curve with the second rib.','Lokaliseer deze onder de clavicula en vergelijk de kromming met de tweede rib.'],
  ['skeleton','Body of sternum','sternum-body','Body of the sternum','Corpus sterni','trunk','The body of the sternum forms the central elongated part of the breastbone.','Het corpus sterni vormt het centrale langwerpige deel van het borstbeen.','Locate the manubrium above and xiphoid process below.','Zoek het manubrium erboven en de processus xiphoideus eronder.'],
  ['muscles','Long head of biceps brachii','biceps-brachii-long-head','Biceps brachii – long head','Biceps brachii – lange kop','upper-limb','The long head is one of the two heads of the biceps muscle in the anterior arm.','De lange kop is een van de twee koppen van de biceps in de voorste bovenarm.','Compare the long and short heads and follow their convergence distally.','Vergelijk de lange en korte kop en volg hun samenkomst distaal.'],
  ['muscles','Short head of biceps brachii','biceps-brachii-short-head','Biceps brachii – short head','Biceps brachii – korte kop','upper-limb','The short head is the second head of the biceps brachii.','De korte kop is de tweede kop van de musculus biceps brachii.','Compare its superior position with the long head near the shoulder.','Vergelijk de proximale ligging met de lange kop bij de schouder.'],
  ['muscles','Long head of triceps brachii','triceps-brachii-long-head','Triceps brachii – long head','Triceps brachii – lange kop','upper-limb','The long head of the triceps lies in the posterior upper arm.','De lange kop van de triceps ligt in de achterste bovenarm.','Trace it from the shoulder region toward the elbow beside the other heads.','Volg deze van de schouderregio naar de elleboog naast de andere koppen.'],
  ['muscles','Brachialis muscle','brachialis','Brachialis','Musculus brachialis','upper-limb','The brachialis lies deep to the biceps in the anterior arm.','De musculus brachialis ligt diep van de biceps in de voorste bovenarm.','Hide the biceps and inspect the muscle at the anterior elbow.','Verberg de biceps en bekijk de spier bij de voorste elleboog.'],
  ['muscles','Brachioradialis muscle','brachioradialis','Brachioradialis','Musculus brachioradialis','upper-limb','The brachioradialis runs along the lateral forearm.','De musculus brachioradialis loopt langs de laterale onderarm.','Trace the muscle from the elbow region toward the distal radius.','Volg de spier vanaf de elleboogregio naar de distale radius.'],
  ['muscles','Supraspinatus muscle','supraspinatus','Supraspinatus','Musculus supraspinatus','upper-limb','The supraspinatus occupies the region above the scapular spine.','De supraspinatus ligt in de regio boven de spina scapulae.','Show the scapula and find the muscle above its spine.','Toon de scapula en zoek de spier boven haar spina.'],
  ['muscles','Infraspinatus muscle','infraspinatus','Infraspinatus','Musculus infraspinatus','upper-limb','The infraspinatus occupies the posterior scapular region below the spine.','De infraspinatus ligt in de achterste scapulaire regio onder de spina.','Compare it with the supraspinatus on the other side of the scapular spine.','Vergelijk deze met de supraspinatus aan de andere zijde van de spina scapulae.'],
  ['muscles','Subscapularis muscle','subscapularis','Subscapularis','Musculus subscapularis','upper-limb','The subscapularis lies on the anterior side of the scapula.','De subscapularis ligt aan de voorzijde van de scapula.','Rotate the scapula to compare its anterior muscle surface with the posterior cuff region.','Draai de scapula om het voorste spieroppervlak te vergelijken met de achterste cuffregio.'],
  ['muscles','Teres minor muscle','teres-minor','Teres minor','Musculus teres minor','upper-limb','Teres minor is a muscle near the lateral border of the scapula.','Teres minor is een spier bij de laterale rand van de scapula.','Compare its position with teres major and infraspinatus.','Vergelijk de ligging met teres major en infraspinatus.'],
  ['muscles','Teres major muscle','teres-major','Teres major','Musculus teres major','upper-limb','Teres major lies in the inferior scapular and posterior axillary region.','Teres major ligt in de onderste scapulaire en achterste axillaire regio.','Inspect it with teres minor and latissimus dorsi visible.','Bekijk deze met teres minor en latissimus dorsi zichtbaar.'],
  ['muscles','Pectoralis minor muscle','pectoralis-minor','Pectoralis minor','Musculus pectoralis minor','trunk','Pectoralis minor lies deep to pectoralis major in the anterior chest.','Pectoralis minor ligt diep van pectoralis major in de voorste borstregio.','Peel the superficial chest layer and locate its path toward the coracoid region.','Verwijder de oppervlakkige borstlaag en zoek het verloop naar de processus coracoideus.'],
  ['muscles','Latissimus dorsi muscle','latissimus-dorsi','Latissimus dorsi','Brede rugspier','trunk','Latissimus dorsi covers a broad region of the lower back and extends toward the upper arm.','Latissimus dorsi beslaat een brede regio van de onderrug en loopt naar de bovenarm.','Inspect the broad trunk surface and its narrower course near the axilla.','Bekijk het brede rompoppervlak en het smallere verloop bij de oksel.'],
  ['muscles','Rectus abdominis muscle','rectus-abdominis','Rectus abdominis','Rechte buikspier','trunk','Rectus abdominis lies along the anterior abdominal wall near the midline.','Rectus abdominis ligt langs de voorste buikwand bij de middellijn.','Compare both sides of the midline and the lateral abdominal layers.','Vergelijk beide zijden van de middellijn en de laterale buiklagen.'],
  ['muscles','Transversus abdominis muscle','transversus-abdominis','Transversus abdominis','Dwarse buikspier','trunk','Transversus abdominis belongs to the deep lateral abdominal muscle layers.','Transversus abdominis behoort tot de diepe laterale buikspierlagen.','Remove the superficial layers and compare the transverse fibre direction.','Verwijder de oppervlakkige lagen en vergelijk de dwarse vezelrichting.'],
  ['muscles','Diaphragm','diaphragm','Diaphragm','Middenrif','trunk','The diaphragm separates the thoracic and abdominal cavities.','Het middenrif scheidt de borst- en buikholte.','Inspect the dome shape from the front and below with organs visible.','Bekijk de koepelvorm van voren en onderen met de organen zichtbaar.'],
  ['muscles','Sternocleidomastoid muscle','sternocleidomastoid','Sternocleidomastoid','Musculus sternocleidomastoideus','head-neck','The sternocleidomastoid is a prominent muscle of the anterolateral neck.','De sternocleidomastoideus is een opvallende spier van de anterolaterale hals.','Trace the two inferior attachment regions toward the mastoid region.','Volg de twee onderste aanhechtingsregio’s naar de processus mastoideus.'],
  ['muscles','Gluteus maximus muscle','gluteus-maximus','Gluteus maximus','Grote bilspier','lower-limb','Gluteus maximus forms a large superficial muscle of the buttock.','Gluteus maximus vormt een grote oppervlakkige spier van de bil.','Compare the superficial layer with gluteus medius underneath.','Vergelijk de oppervlakkige laag met de gluteus medius eronder.'],
  ['muscles','Gluteus medius muscle','gluteus-medius','Gluteus medius','Middelste bilspier','lower-limb','Gluteus medius lies on the lateral aspect of the pelvis.','Gluteus medius ligt aan de laterale zijde van het bekken.','Show the hip bone and inspect the route toward the proximal femur.','Toon het heupbeen en bekijk het verloop naar de proximale femur.'],
  ['muscles','Gluteus minimus muscle','gluteus-minimus','Gluteus minimus','Kleine bilspier','lower-limb','Gluteus minimus lies deep to gluteus medius.','Gluteus minimus ligt diep van de gluteus medius.','Remove the overlying muscle and compare their positions on the hip bone.','Verwijder de bovenliggende spier en vergelijk hun ligging op het heupbeen.'],
  ['muscles','Rectus femoris muscle','rectus-femoris','Rectus femoris','Musculus rectus femoris','lower-limb','Rectus femoris lies in the anterior thigh and belongs to the quadriceps group.','Rectus femoris ligt in de voorste dij en behoort tot de quadricepsgroep.','Compare it with the medial, lateral and deep quadriceps components.','Vergelijk deze met de mediale, laterale en diepe quadricepscomponenten.'],
  ['muscles','Vastus lateralis muscle','vastus-lateralis','Vastus lateralis','Musculus vastus lateralis','lower-limb','Vastus lateralis is the lateral component of the quadriceps group.','Vastus lateralis is de laterale component van de quadricepsgroep.','Compare the lateral thigh contour with vastus medialis.','Vergelijk de laterale dijcontour met vastus medialis.'],
  ['muscles','Vastus medialis muscle','vastus-medialis','Vastus medialis','Musculus vastus medialis','lower-limb','Vastus medialis lies on the medial side of the anterior thigh.','Vastus medialis ligt aan de mediale zijde van de voorste dij.','Follow its position toward the medial knee region.','Volg de ligging naar de mediale knieregio.'],
  ['muscles','Vastus intermedius muscle','vastus-intermedius','Vastus intermedius','Musculus vastus intermedius','lower-limb','Vastus intermedius lies deep to rectus femoris.','Vastus intermedius ligt diep van rectus femoris.','Hide rectus femoris and inspect the deep quadriceps layer.','Verberg rectus femoris en bekijk de diepe quadricepslaag.'],
  ['muscles','Sartorius muscle','sartorius','Sartorius','Musculus sartorius','lower-limb','Sartorius crosses the anterior thigh obliquely toward the medial knee.','Sartorius kruist de voorste dij schuin naar de mediale knie.','Trace its long narrow path across the other thigh muscles.','Volg het lange, smalle verloop over de andere dijspieren.'],
  ['muscles','Semitendinosus muscle','semitendinosus','Semitendinosus','Musculus semitendinosus','lower-limb','Semitendinosus lies in the posterior thigh among the hamstrings.','Semitendinosus ligt in de achterste dij tussen de hamstrings.','Inspect the distal tendon and compare it with semimembranosus.','Bekijk de distale pees en vergelijk met semimembranosus.'],
  ['muscles','Semimembranosus muscle','semimembranosus','Semimembranosus','Musculus semimembranosus','lower-limb','Semimembranosus belongs to the medial posterior thigh muscle group.','Semimembranosus behoort tot de mediale achterste dijspiergroep.','Compare its deeper position with semitendinosus.','Vergelijk de diepere ligging met semitendinosus.'],
  ['muscles','Long head of biceps femoris','biceps-femoris-long-head','Biceps femoris – long head','Biceps femoris – lange kop','lower-limb','The long head of biceps femoris lies in the posterior thigh.','De lange kop van biceps femoris ligt in de achterste dij.','Compare its lateral distal course with the medial hamstring components.','Vergelijk het laterale distale verloop met de mediale hamstringcomponenten.'],
  ['muscles','Medial head of gastrocnemius','gastrocnemius-medial-head','Gastrocnemius – medial head','Gastrocnemius – mediale kop','lower-limb','The medial head is one of the two superficial gastrocnemius muscle heads in the calf.','De mediale kop is een van de twee oppervlakkige gastrocnemiuskoppen in de kuit.','Compare the medial and lateral heads and the deeper soleus.','Vergelijk de mediale en laterale kop en de diepere soleus.'],
  ['muscles','Soleus muscle','soleus','Soleus','Musculus soleus','lower-limb','Soleus lies deep to gastrocnemius in the posterior leg.','Soleus ligt diep van gastrocnemius in het achterste onderbeen.','Peel away gastrocnemius to identify the broader deep calf muscle.','Verwijder gastrocnemius om de bredere diepe kuitspier te herkennen.'],
  ['muscles','Tibialis anterior muscle','tibialis-anterior','Tibialis anterior','Musculus tibialis anterior','lower-limb','Tibialis anterior occupies the anterior leg beside the tibia.','Tibialis anterior ligt in het voorste onderbeen naast de tibia.','Trace its course toward the medial foot and compare the posterior calf.','Volg het verloop naar de mediale voet en vergelijk met de achterste kuit.'],
  ['muscles','Calcaneal tendon','achilles-tendon','Achilles tendon','Achillespees','lower-limb','The calcaneal tendon connects the posterior calf muscle complex to the calcaneus.','De achillespees verbindt het achterste kuitspiercomplex met de calcaneus.','Show soleus, gastrocnemius and calcaneus together to inspect the tendon.','Toon soleus, gastrocnemius en calcaneus samen om de pees te bekijken.'],
  ['nerves','Median nerve','median-nerve','Median nerve','Nervus medianus','upper-limb','The median nerve passes through the upper limb toward the palm.','De nervus medianus loopt door het bovenste lidmaat naar de handpalm.','Follow the visible pathway from the arm into the forearm and wrist.','Volg de zichtbare baan van de bovenarm naar de onderarm en pols.'],
  ['nerves','Ulnar nerve','ulnar-nerve','Ulnar nerve','Nervus ulnaris','upper-limb','The ulnar nerve passes through the medial elbow region toward the hand.','De nervus ulnaris passeert de mediale elleboogregio op weg naar de hand.','Compare its elbow course with the median and radial nerves.','Vergelijk het elleboogverloop met de nervus medianus en radialis.'],
  ['nerves','Radial nerve','radial-nerve','Radial nerve','Nervus radialis','upper-limb','The radial nerve passes through the arm and lateral elbow region.','De nervus radialis loopt door de bovenarm en laterale elleboogregio.','Rotate the arm model to inspect the nerve relative to the humerus.','Draai het bovenarmmodel om de zenuw ten opzichte van de humerus te bekijken.'],
  ['nerves','Axillary nerve','axillary-nerve','Axillary nerve','Nervus axillaris','upper-limb','The axillary nerve is located around the shoulder region.','De nervus axillaris ligt rond de schouderregio.','Show the proximal humerus and inspect the pathway around the shoulder.','Toon de proximale humerus en bekijk de baan rond de schouder.'],
  ['nerves','Musculocutaneous nerve','musculocutaneous-nerve','Musculocutaneous nerve','Nervus musculocutaneus','upper-limb','The musculocutaneous nerve runs through the anterior arm muscle region.','De nervus musculocutaneus loopt door de voorste bovenarmspierregio.','Compare its visible position with brachialis and biceps brachii.','Vergelijk de zichtbare ligging met brachialis en biceps brachii.'],
  ['nerves','Sciatic nerve','sciatic-nerve','Sciatic nerve','Nervus ischiadicus','lower-limb','The sciatic nerve runs through the gluteal and posterior thigh regions.','De nervus ischiadicus loopt door de bilregio en achterste dijregio.','Rotate to the posterior view and follow the visible trunk toward the knee.','Draai naar achteraanzicht en volg de zichtbare stam naar de knie.'],
  ['nerves','Femoral nerve','femoral-nerve','Femoral nerve','Nervus femoralis','lower-limb','The femoral nerve passes into the anterior thigh region.','De nervus femoralis loopt naar de voorste dijregio.','Compare the nerve with the femoral vessels and anterior thigh muscles.','Vergelijk de zenuw met de femorale vaten en voorste dijspieren.'],
  ['nerves','Obturator nerve','obturator-nerve','Obturator nerve','Nervus obturatorius','lower-limb','The obturator nerve passes through the pelvic region toward the medial thigh.','De nervus obturatorius loopt door de bekkenregio naar de mediale dij.','Show the hip bone and inspect the visible route toward the obturator region.','Toon het heupbeen en bekijk de zichtbare baan naar de obturatorregio.'],
  ['nerves','Tibial nerve','tibial-nerve','Tibial nerve','Nervus tibialis','lower-limb','The tibial nerve runs through the posterior leg toward the foot.','De nervus tibialis loopt door het achterste onderbeen naar de voet.','Follow the visible nerve in the posterior calf and near the ankle.','Volg de zichtbare zenuw in de achterste kuit en bij de enkel.'],
  ['nerves','Common fibular nerve','common-fibular-nerve','Common fibular nerve','Nervus fibularis communis','lower-limb','The common fibular nerve passes near the lateral knee and fibular head region.','De nervus fibularis communis passeert nabij de laterale knie en fibulakop.','Show the fibula and compare the pathway with the tibial nerve.','Toon de fibula en vergelijk de baan met de nervus tibialis.'],
  ['nerves','Optic nerve (II)','optic-nerve','Optic nerve (II)','Nervus opticus (II)','head-neck','The optic nerve connects the eye region to the intracranial visual pathway.','De nervus opticus verbindt de oogregio met de intracraniële visuele baan.','Inspect the visible nerve from the orbit toward the cranial base.','Bekijk de zichtbare zenuw vanaf de oogkas naar de schedelbasis.'],
  ['nerves','Facial nerve (VII)','facial-nerve','Facial nerve (VII)','Nervus facialis (VII)','head-neck','The facial nerve is the seventh cranial nerve.','De nervus facialis is de zevende hersenzenuw.','Inspect its visible course in the temporal and facial regions.','Bekijk het zichtbare verloop in de temporale en faciale regio’s.'],
  ['nerves','Trigeminal nerve (V)','trigeminal-nerve','Trigeminal nerve (V)','Nervus trigeminus (V)','head-neck','The trigeminal nerve is the fifth cranial nerve.','De nervus trigeminus is de vijfde hersenzenuw.','Compare the main trunk with available named branches in the cranial model.','Vergelijk de hoofdstam met beschikbare benoemde takken in het schedelmodel.'],
  ['nerves','Vagus nerve (X)','vagus-nerve','Vagus nerve (X)','Nervus vagus (X)','head-neck','The vagus nerve extends from the cranial region down through the neck and into the trunk.','De nervus vagus loopt vanuit de craniale regio door de hals naar de romp.','Follow the visible course and compare it with the neck vessels.','Volg het zichtbare verloop en vergelijk dit met de halsvaten.'],
  ['vessels','Ascending aorta','ascending-aorta','Ascending aorta','Aorta ascendens','trunk','The ascending aorta is the proximal upward portion of the aorta.','De aorta ascendens is het proximale opgaande deel van de aorta.','Compare its position with the aortic arch and surrounding thoracic structures.','Vergelijk de ligging met de aortaboog en omliggende thoracale structuren.'],
  ['vessels','Abdominal aorta','abdominal-aorta','Abdominal aorta','Aorta abdominalis','trunk','The abdominal aorta runs in the posterior abdominal region.','De aorta abdominalis loopt in de achterste buikregio.','Show the spine and inspect the major vessel course relative to it.','Toon de wervelkolom en bekijk het verloop van het grote vat ten opzichte daarvan.'],
  ['vessels','Thoracic aorta','thoracic-aorta','Thoracic aorta','Aorta thoracica','trunk','The thoracic aorta descends through the thorax.','De aorta thoracica daalt door de borstkas.','Rotate to a lateral view and compare its position with the oesophagus.','Draai naar zijaanzicht en vergelijk de ligging met de oesophagus.'],
  ['vessels','Brachial artery','brachial-artery','Brachial artery','Arteria brachialis','upper-limb','The brachial artery runs through the upper arm toward the elbow.','De arteria brachialis loopt door de bovenarm naar de elleboog.','Follow it toward the elbow and compare the forearm artery pathways.','Volg deze naar de elleboog en vergelijk de banen van de onderarmslagaders.'],
  ['vessels','Radial artery','radial-artery','Radial artery','Arteria radialis','upper-limb','The radial artery runs on the radial side of the forearm.','De arteria radialis loopt aan de radiale zijde van de onderarm.','Show the radius to compare the vessel with the ulnar artery.','Toon de radius om het vat te vergelijken met de arteria ulnaris.'],
  ['vessels','Ulnar artery','ulnar-artery','Ulnar artery','Arteria ulnaris','upper-limb','The ulnar artery runs through the forearm toward the hand.','De arteria ulnaris loopt door de onderarm naar de hand.','Compare the ulnar and radial vessel courses near the wrist.','Vergelijk de ulnaire en radiale vaatbanen nabij de pols.'],
  ['vessels','Femoral artery','femoral-artery','Femoral artery','Arteria femoralis','lower-limb','The femoral artery runs through the thigh region.','De arteria femoralis loopt door de dijregio.','Compare its proximal position with the femoral nerve and vein.','Vergelijk de proximale ligging met de nervus femoralis en vena femoralis.'],
  ['vessels','Femoral vein','femoral-vein','Femoral vein','Vena femoralis','lower-limb','The femoral vein is a major deep vein of the thigh.','De vena femoralis is een grote diepe ader van de dij.','Trace the vein alongside the femoral artery in the visible model.','Volg de ader naast de arteria femoralis in het zichtbare model.'],
  ['vessels','Great saphenous vein','great-saphenous-vein','Great saphenous vein','Vena saphena magna','lower-limb','The great saphenous vein follows a superficial course along the medial lower limb.','De vena saphena magna volgt een oppervlakkig verloop langs het mediale onderste lidmaat.','Inspect its course relative to the deep femoral vessel region.','Bekijk het verloop ten opzichte van de diepe femorale vaatregio.'],
  ['vessels','Cephalic vein','cephalic-vein','Cephalic vein','Vena cephalica','upper-limb','The cephalic vein is a superficial vein on the lateral side of the upper limb.','De vena cephalica is een oppervlakkige ader aan de laterale zijde van het bovenste lidmaat.','Compare it with the more medial basilic vein.','Vergelijk deze met de meer mediale vena basilica.'],
  ['vessels','Basilic vein','basilic-vein','Basilic vein','Vena basilica','upper-limb','The basilic vein courses superficially along the medial upper limb.','De vena basilica loopt oppervlakkig langs het mediale bovenste lidmaat.','Identify the medial course and compare with the lateral cephalic vein.','Identificeer het mediale verloop en vergelijk met de laterale vena cephalica.'],
  ['vessels','Internal carotid artery','internal-carotid-artery','Internal carotid artery','Arteria carotis interna','head-neck','The internal carotid artery ascends through the neck toward the cranial cavity.','De arteria carotis interna stijgt door de hals naar de schedelholte.','Compare its course with the external carotid artery.','Vergelijk het verloop met de arteria carotis externa.'],
  ['vessels','External carotid artery','external-carotid-artery','External carotid artery','Arteria carotis externa','head-neck','The external carotid artery runs in the neck and has branches in the head and neck.','De arteria carotis externa loopt in de hals en heeft takken in hoofd en hals.','Inspect visible branches and compare the internal carotid trunk.','Bekijk zichtbare takken en vergelijk de stam van de arteria carotis interna.'],
  ['vessels','Superior vena cava','superior-vena-cava','Superior vena cava','Bovenste holle ader','trunk','The superior vena cava is a large vein in the upper thoracic region.','De vena cava superior is een grote ader in de bovenste thoracale regio.','Inspect its position relative to the ascending aorta.','Bekijk de ligging ten opzichte van de aorta ascendens.'],
  ['organs','Kidney','kidney','Kidney','Nier','trunk','The kidneys lie in the posterior abdominal region on either side of the spine.','De nieren liggen in de achterste buikregio aan weerszijden van de wervelkolom.','Compare left and right kidneys and identify the medial hilar region.','Vergelijk de linker- en rechternier en herken de mediale hilusregio.'],
  ['organs','Liver','liver','Liver','Lever','trunk','The liver occupies much of the upper right abdominal region.','De lever neemt een groot deel van de rechterbovenbuikregio in.','Inspect its superior and inferior surfaces relative to the diaphragm and gallbladder.','Bekijk het boven- en onderoppervlak ten opzichte van het diafragma en de galblaas.'],
  ['organs','Stomach','stomach','Stomach','Maag','trunk','The stomach lies in the upper abdominal region between the oesophagus and duodenum.','De maag ligt in de bovenbuikregio tussen de oesophagus en het duodenum.','Follow the visible entry and exit regions and rotate around the curvatures.','Volg de zichtbare ingangs- en uitgangsregio’s en draai rond de curvaturen.'],
  ['organs','Spleen','spleen','Spleen','Milt','trunk','The spleen lies in the upper left abdominal region.','De milt ligt in de linkerbovenbuikregio.','Show the stomach and left kidney to compare their spatial relationship.','Toon de maag en linkernier om hun ruimtelijke relatie te vergelijken.'],
  ['organs','Pancreas','pancreas','Pancreas','Alvleesklier','trunk','The pancreas extends across the upper abdomen behind the stomach region.','De pancreas loopt door de bovenbuik achter de maagregio.','Hide the stomach and identify the pancreatic region beside the duodenum.','Verberg de maag en herken de pancreasregio naast het duodenum.'],
  ['organs','Gallbladder','gallbladder','Gallbladder','Galblaas','trunk','The gallbladder lies at the inferior surface of the liver.','De galblaas ligt aan het onderoppervlak van de lever.','Rotate underneath the liver to see where the gallbladder sits.','Draai onder de lever om te zien waar de galblaas ligt.'],
  ['organs','Duodenum','duodenum','Duodenum','Twaalfvingerige darm','trunk','The duodenum is the first part of the small intestine beyond the stomach.','Het duodenum is het eerste deel van de dunne darm na de maag.','Compare its curve with the pancreatic region.','Vergelijk de kromming met de pancreasregio.'],
  ['organs','Trachea','trachea','Trachea','Luchtpijp','head-neck','The trachea extends from the laryngeal region into the thorax.','De trachea loopt van de laryngeale regio naar de borstkas.','Follow its visible course and compare it with the oesophagus behind it.','Volg het zichtbare verloop en vergelijk met de oesophagus erachter.'],
  ['organs','Oesophagus','oesophagus','Oesophagus','Slokdarm','trunk','The oesophagus extends from the throat through the thorax toward the stomach.','De oesophagus loopt van de keel door de borstkas naar de maag.','Inspect the lateral view to compare its course with the trachea.','Bekijk het zijaanzicht om het verloop met de trachea te vergelijken.'],
  ['organs','Thyroid gland','thyroid-gland','Thyroid gland','Schildklier','head-neck','The thyroid gland lies in the anterior neck around the upper tracheal region.','De schildklier ligt in de voorste hals rond de bovenste trachearegio.','Show the trachea and inspect the gland in anterior and lateral views.','Toon de trachea en bekijk de klier in voor- en zijaanzicht.'],
  ['organs','Urinary bladder','urinary-bladder','Urinary bladder','Urineblaas','trunk','The urinary bladder lies within the pelvic region.','De urineblaas ligt in de bekkenregio.','Show the pelvic bones to orient its position inside the pelvis.','Toon de bekkenbeenderen om de ligging in het bekken te oriënteren.'],
  ['organs','Sigmoid colon','sigmoid-colon','Sigmoid colon','Colon sigmoideum','trunk','The sigmoid colon is a curved portion of the large bowel leading toward the rectum.','Het colon sigmoideum is een gebogen deel van de dikke darm richting rectum.','Trace the visible curve from the descending colon toward the pelvic region.','Volg de zichtbare kromming van het colon descendens naar de bekkenregio.'],
  ['joints','Hip joint','hip-joint','Hip joint','Heupgewricht','lower-limb','The hip joint connects the femoral head and acetabular region.','Het heupgewricht verbindt de femurkop met de acetabulaire regio.','Display the hip bone and femur together to inspect the joint.','Toon heupbeen en femur samen om het gewricht te bekijken.'],
  ['joints','Knee joint','knee-joint','Knee joint','Kniegewricht','lower-limb','The knee region brings together the distal femur, proximal tibia and patella.','De knieregio brengt de distale femur, proximale tibia en patella samen.','Compare anterior and lateral views and add ligaments if available.','Vergelijk voor- en zijaanzicht en voeg ligamenten toe indien beschikbaar.'],
  ['joints','Elbow joint','elbow-joint','Elbow joint','Ellebooggewricht','upper-limb','The elbow region contains the articulation of the humerus with the radius and ulna.','De elleboogregio bevat de articulatie van de humerus met radius en ulna.','Rotate to see how the forearm bones meet the distal humerus.','Draai om te zien hoe de onderarmbotten de distale humerus ontmoeten.'],
  ['joints','Ankle joint','ankle-joint','Ankle joint','Enkelgewricht','lower-limb','The ankle joint involves the distal tibia and fibula around the talus.','Het enkelgewricht betreft de distale tibia en fibula rond de talus.','Locate the medial and lateral malleoli around the talus.','Lokaliseer de mediale en laterale malleoli rond de talus.'],
  ['joints','Radiocarpal joint','wrist-joint','Radiocarpal joint','Polsgewricht','upper-limb','The radiocarpal joint lies between the distal forearm and proximal carpal row.','Het radiocarpale gewricht ligt tussen de distale onderarm en proximale rij handwortelbeentjes.','Inspect the radius and proximal carpal bones together.','Bekijk de radius en proximale handwortelbeentjes samen.'],
  ['ligaments','Anterior cruciate ligament','acl','Anterior cruciate ligament (ACL)','Voorste kruisband (VKB)','lower-limb','The anterior cruciate ligament lies within the knee joint.','De voorste kruisband ligt binnen het kniegewricht.','Isolate the ligament and compare its direction with the posterior cruciate ligament.','Isoleer het ligament en vergelijk de richting met de achterste kruisband.'],
  ['ligaments','Posterior cruciate ligament','pcl','Posterior cruciate ligament (PCL)','Achterste kruisband (AKB)','lower-limb','The posterior cruciate ligament lies within the knee alongside the anterior cruciate ligament.','De achterste kruisband ligt in de knie naast de voorste kruisband.','Compare both cruciate ligaments in a lateral and posterior view.','Vergelijk beide kruisbanden in zij- en achteraanzicht.'],
  ['ligaments','Fibular collateral ligament','lateral-collateral-ligament','Fibular collateral ligament (LCL)','Laterale collaterale band (LCL)','lower-limb','The fibular collateral ligament lies on the lateral side of the knee.','Het ligamentum collaterale fibulare ligt aan de laterale zijde van de knie.','Show the fibula and locate the ligament relative to the knee joint.','Toon de fibula en lokaliseer het ligament ten opzichte van het kniegewricht.'],
  ['ligaments','Annular ligament of radius','annular-ligament','Annular ligament of the radius','Ligamentum anulare radii','upper-limb','The annular ligament surrounds the radial head in the proximal forearm region.','Het ligamentum anulare omgeeft de radiuskop in de proximale onderarmregio.','Display the radial head with the ulna and inspect the ring-shaped ligament.','Toon de radiuskop met de ulna en bekijk het ringvormige ligament.'],
  ['ligaments','Anterior longitudinal ligament','anterior-longitudinal-ligament','Anterior longitudinal ligament','Ligamentum longitudinale anterius','trunk','The anterior longitudinal ligament runs along the anterior vertebral column.','Het ligamentum longitudinale anterius loopt langs de voorzijde van de wervelkolom.','Compare its course with the vertebral bodies from a lateral view.','Vergelijk het verloop met de wervellichamen vanuit zijaanzicht.']
];

const areas = [
  {id:'head-neck', en:'Head and neck anatomy', nl:'Hoofd- en halsanatomie', text:{en:'Explore skull bones, cervical vertebrae, cranial nerves and the anterior neck. Begin with the bony landmarks before adding the nerve and vessel layers.',nl:'Verken schedelbeenderen, halswervels, hersenzenuwen en de voorste hals. Begin met benige oriëntatiepunten voordat je zenuw- en vaatlagen toevoegt.'}},
  {id:'upper-limb', en:'Upper limb anatomy', nl:'Anatomie van het bovenste lidmaat', text:{en:'Study the shoulder girdle, arm, elbow, forearm and wrist. Compare anterior and posterior compartments and the named nerves and vessels in each region.',nl:'Bestudeer schoudergordel, bovenarm, elleboog, onderarm en pols. Vergelijk voorste en achterste compartimenten en de benoemde zenuwen en vaten per regio.'}},
  {id:'trunk', en:'Thorax, abdomen and pelvis anatomy', nl:'Thorax-, buik- en bekkenanatomie', text:{en:'Study the trunk from the spine and rib cage to the abdominal organs and vessels. Use an anatomical section to compare structures in depth.',nl:'Bestudeer de romp van de wervelkolom en ribbenkast tot de buikorganen en vaten. Gebruik een anatomische doorsnede om structuren in de diepte te vergelijken.'}},
  {id:'lower-limb', en:'Lower limb anatomy', nl:'Anatomie van het onderste lidmaat', text:{en:'Explore the hip, thigh, knee, leg and foot. Start with bones and joints, then add superficial and deep muscles, nerves and vascular structures.',nl:'Verken heup, dij, knie, onderbeen en voet. Begin met botten en gewrichten en voeg dan oppervlakkige en diepe spieren, zenuwen en bloedvaten toe.'}}
];
const layers = {
  skeleton:{en:'Bones',nl:'Botten'}, muscles:{en:'Muscles and tendons',nl:'Spieren en pezen'}, nerves:{en:'Nerves',nl:'Zenuwen'}, vessels:{en:'Blood vessels',nl:'Bloedvaten'}, organs:{en:'Organs',nl:'Organen'}, joints:{en:'Joints',nl:'Gewrichten'}, ligaments:{en:'Ligaments',nl:'Ligamenten'}
};
const normalize = s => String(s ?? '').toLowerCase().replace(/\.[lr]$/,'').replace(/[^a-z0-9]+/g,' ').trim();
const rel = (slug,lang) => lang==='nl' ? 'nl/anatomie/structuren/'+slug+'/' : 'anatomy/structures/'+slug+'/';
const areaRel = (slug,lang) => lang==='nl' ? 'nl/anatomie/regios/'+slug+'/' : 'anatomy/regions/'+slug+'/';
const layerRel = (layer,lang) => lang==='nl' ? 'nl/anatomie/systemen/'+layer+'/' : 'anatomy/systems/'+layer+'/';
const indexRel = lang => lang==='nl' ? 'nl/anatomie/structuren/' : 'anatomy/structures/';

export function prepareStructureSeo(root, {canonical, viewer = canonical, href, escape, json, pageMeta, css, disclaimer}) {
  const datasets = new Map(), pages = [];
  for (const layer of Object.keys(layers)) {
    try { datasets.set(layer, JSON.parse(fs.readFileSync(path.join(root,'data',layer+'.json'),'utf8')).structures ?? []); }
    catch { datasets.set(layer,[]); }
  }
  for (const [layer,source,slug,en,nl,area,enDesc,nlDesc,enTask,nlTask] of rows) {
    const matches = (datasets.get(layer) ?? []).filter(s => normalize(s.sourceName)===normalize(source));
    if (!matches.length) continue;
    pages.push({layer,slug,names:{en,nl},area,desc:{en:enDesc,nl:nlDesc},task:{en:enTask,nl:nlTask},matches,latin:matches[0].latin});
  }
  // Expand only records with distinct terms and useful source data. Keep paired sides together.
  const regionFor={caput:'head-neck',collum:'head-neck',thorax:'trunk',abdomen:'trunk',pelvis:'trunk','membrum-superius':'upper-limb','membrum-inferius':'lower-limb'};
  const used = new Set(pages.flatMap(p=>p.matches.map(s=>s.id)));
  const slugs = new Set(pages.map(p=>p.slug));
  const additional=new Map();
  for(const [layer,items] of datasets)for(const s of items){
    if(used.has(s.id)||!s.latin||!s.sourceName||s.members?.length||!regionFor[s.bodyPart]) continue;
    const en=s.sourceName.replace(/\.[LR]$/i,'').replace(/_/g,' ').trim();
    if(!en||en.includes('(')||en.includes(')')||en.length>100)continue;
    const slug=layer+'-'+normalize(en).replace(/ +/g,'-');
    if(slugs.has(slug)||slug.length<=layer.length+3)continue;
    const area=regionFor[s.bodyPart];
    const fields=[
      ['Origo','Origin',s.attachments?.origin],['Insertio','Insertion',s.attachments?.insertion],
      ['Werking','Action',s.attachments?.action],['Innervatie','Innervation',s.innervation],
      ['Bloedtoevoer','Blood supply',s.bloodSupply],['Verloop','Course',s.course],
      ['Gewrichtsverbindingen','Articulations',s.articulations?.join(', ')]
    ].filter(x=>typeof x[2]==='string'&&x[2].trim().length>2);
    const described=s.descriptionSource && s.descriptionSource!=='template' && s.description?.nl?.length>55 && s.description?.en?.length>55;
    if(!described && fields.length<2)continue;
    const latin=s.latin.trim(), nl=s.dutch||latin;
    if(!additional.has(slug)){
      const region=areas.find(x=>x.id===area);
      additional.set(slug,{layer,slug,names:{en,nl},area,latin,fields,matches:[],
        desc:described?s.description:{en:en+' · '+layers[layer].en+' · '+region.en+'.',nl:nl+' · '+layers[layer].nl+' · '+region.nl+'.'},
        task:{en:'Find '+latin+' in the '+layers[layer].en.toLowerCase()+' layer. Hide the labels and identify it again from the opposite side.',nl:'Zoek '+latin+' in de laag '+layers[layer].nl.toLowerCase()+'. Verberg de labels en herken de structuur opnieuw vanuit het tegenovergestelde aanzicht.'}});
    }
    const p=additional.get(slug);
    if(p.area===area && normalize(p.latin)===normalize(latin))p.matches.push(s);
  }
  pages.push(...additional.values());
  const byId = new Map(), byName = new Map();
  for (const p of pages) {
    for (const m of p.matches) byId.set(m.id,p);
    for (const n of [p.names.en,p.names.nl,p.latin]) byName.set(normalize(n),p);
  }
  const urls = [];
  const link = (p,lang) => '<li><a href="'+escape(href(rel(p.slug,lang)))+'">'+escape(p.names[lang])+'</a><span lang="la">'+escape(p.latin)+'</span></li>';
  const list = (ps,lang) => '<ul class="structure-links">'+ps.map(p=>link(p,lang)).join('')+'</ul>';
  const areaLinks = lang => areas.map(a=>'<li><a href="'+href(areaRel(a.id,lang))+'">'+escape(a[lang])+'</a></li>').join('');
  const alternate = routes => '<link rel="alternate" hreflang="en" href="'+href(routes.en)+'"><link rel="alternate" hreflang="nl" href="'+href(routes.nl)+'"><link rel="alternate" hreflang="x-default" href="'+href(routes.en)+'">';
  const file = (route,html) => {
    const dir=path.join(root,route);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'index.html'),html);urls.push(href(route));
  };
  const page = ({lang,routes,title,description,body,breadcrumbs=[]}) => {
    const isNl=lang==='nl', url=href(routes[lang]);
    const crumbItems=[{label:'Anatavio',url:canonical},...breadcrumbs,{label:title,url}];
    const schema=[{'@context':'https://schema.org','@type':'WebPage',name:title,description,url,inLanguage:lang,isPartOf:{'@type':'WebSite',name:'Anatavio',url:canonical}},{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbItems.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.label,item:c.url}))}];
    const crumb = '<nav aria-label="'+(isNl?'Broodkruimelpad':'Breadcrumb')+'">'+crumbItems.map((c,i)=>i===crumbItems.length-1?'<span aria-current="page">'+escape(c.label)+'</span>':'<a href="'+escape(c.url)+'">'+escape(c.label)+'</a>').join(' / ')+'</nav>';
    return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+pageMeta(title+' | Anatavio',description,url,lang)+alternate(routes)+'<link rel="icon" href="'+href('favicon.svg')+'" type="image/svg+xml"><style>'+css+' .model-actions{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:20px 0}.study-box{padding:16px;border:1px solid currentColor;border-radius:12px;margin:20px 0}main nav{font-size:.85rem;opacity:.85}main h1{margin-top:24px}.term{font-size:1.05rem;opacity:.85}</style><script type="application/ld+json">'+json(schema)+'</script></head><body><header><a href="'+canonical+'"><img src="'+href('favicon.svg')+'" alt=""> <strong>Anatavio</strong></a><a href="'+href(routes[isNl?'en':'nl'])+'" lang="'+(isNl?'en':'nl')+'">'+(isNl?'English':'Nederlands')+'</a></header><main>'+crumb+'<h1>'+escape(title)+'</h1>'+body+'</main><footer><p>'+escape(disclaimer[lang])+'</p><p>'+(isNl?'3D-modelreferentie: Z-Anatomy en BodyParts3D. Zie de credits en bronlicenties in de atlas. De gidsbeschrijvingen zijn eigen didactische oriëntatieteksten.':'3D model reference: Z-Anatomy and BodyParts3D. See credits and source licenses in the atlas. Guide descriptions are original educational orientation notes.')+'</p><a href="'+href(indexRel(lang))+'">'+(isNl?'Alle anatomiestructuren':'All anatomy structures')+'</a></footer></body></html>';
  };
  const pairs = [
    ['radius','ulna','wrist and elbow','pols en elleboog'],
    ['tibia','fibula','knee and ankle','knie en enkel'],
    ['atlas-c1','axis-c2','first two cervical vertebrae','eerste twee halswervels'],
    ['acl','pcl','cruciate ligaments of the knee','kruisbanden van de knie'],
    ['median-nerve','ulnar-nerve','nerve paths through the forearm','zenuwbanen door de onderarm'],
    ['radial-artery','ulnar-artery','arteries of the forearm','slagaders van de onderarm'],
    ['trachea','oesophagus','air and food passages','luchtweg en voedselweg'],
    ['femoral-artery','femoral-vein','vessels of the thigh','bloedvaten van het bovenbeen'],
    ['supraspinatus','infraspinatus','muscles on the scapula','spieren op het schouderblad'],
    ['talus','calcaneus','bones of the hindfoot','botten van de achtervoet'],
    ['mandible','maxilla','jaw bones','kaakbeenderen'],
    ['biceps-brachii-long-head','biceps-brachii-short-head','two heads of biceps brachii','twee koppen van de biceps brachii']
  ];
  const comparisonLinks = new Map();
  for (const [left,right,en,nl] of pairs) {
    const a=pages.find(p=>p.slug===left), b=pages.find(p=>p.slug===right);
    if(!a||!b) continue;
    const routes={en:'anatomy/compare/'+left+'-vs-'+right+'/',nl:'nl/anatomie/vergelijk/'+left+'-en-'+right+'/'};
    for (const lang of ['en','nl']) {
      const isNl=lang==='nl';
      const title=a.names[lang]+(isNl?' en ':' vs ')+b.names[lang];
      const description=(isNl?'Vergelijk in 3D – '+nl:'Compare in 3D – '+en)+'. '+title+'.';
      const sections=[a,b].map(p=>{
        const url=new URL(viewer);
        url.searchParams.set('structure',p.matches[0].id);
        url.searchParams.set('q',p.latin);
        comparisonLinks.set(p.slug+lang,'<p><a href="'+escape(href(routes[lang]))+'">'+(isNl?'Vergelijk':'Compare')+' · '+escape(title)+'</a></p>');
        return '<article><h2><a href="'+escape(href(rel(p.slug,lang)))+'">'+escape(p.names[lang])+'</a></h2><p lang="la">'+escape(p.latin)+'</p><p>'+escape(p.desc[lang])+'</p><a class="cta" href="'+escape(url.href)+'">'+(isNl?'Bekijk in 3D':'View in 3D')+'</a></article>';
      }).join('');
      const tasks=[a,b].map(p=>'<details><summary style="padding:12px;cursor:pointer">'+escape(p.task[lang])+'</summary><p>'+escape(p.names[lang])+' · '+escape(p.latin)+'</p></details>').join('');
      const body='<p>'+escape(description)+'</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:20px;overflow-wrap:anywhere">'+sections+'</div><h2>'+(isNl?'Herken je beide structuren?':'Can you identify both structures?')+'</h2>'+tasks;
      file(routes[lang],page({lang,routes,title,description,body,breadcrumbs:[{label:isNl?'Anatomische structuren':'Anatomy structures',url:href(indexRel(lang))}]}));
    }
  }
  for (const p of pages) for (const lang of ['en','nl']) {
    const isNl=lang==='nl', area=areas.find(a=>a.id===p.area);
    const routes={en:rel(p.slug,'en'),nl:rel(p.slug,'nl')};
    const ctas=p.matches.map(m=>{
      const u=new URL(viewer);u.searchParams.set('structure',m.id);u.searchParams.set('q',m.latin);
      const side=m.side==='dexter'?(isNl?'Rechts':'Right'):m.side==='sinister'?(isNl?'Links':'Left'):'';
      return '<a class="cta" href="'+escape(u.href)+'">'+(isNl?'Bekijk in 3D':'View in 3D')+(side?' · '+side:'')+'</a>';
    }).join('');
    const next=pages.filter(x=>x.slug!==p.slug&&x.area===p.area).sort((a,b)=>Number(b.layer===p.layer)-Number(a.layer===p.layer)).slice(0,8);
    const title=p.names[lang]+(isNl?' – anatomie in 3D':' – 3D anatomy');
    const description=p.desc[lang]+' '+(isNl?'Bekijk de structuur in de gratis interactieve 3D-atlas van Anatavio.':'Explore the structure in Anatavio’s free interactive 3D anatomy atlas.');
    const metadata=p.fields?.length?'<dl>'+p.fields.map(f=>'<dt>'+escape(f[isNl?0:1])+'</dt><dd>'+escape(f[2])+'</dd>').join('')+'</dl><small>'+(isNl?'Bron: Anatavio-modelgegevens. Raadpleeg de atlas voor de bronlicenties. Geen klinische verificatie.':'Source: Anatavio model data. See the atlas for source licences. Not clinically verified.')+'</small>':'';
    const body=metadata+'<p class="term" lang="la">'+escape(p.latin)+'</p><p>'+escape(p.desc[lang])+'</p><div class="model-actions">'+ctas+'</div>'+(comparisonLinks.get(p.slug+lang)||'')+'<h2>'+(isNl?'Anatomische oriëntatie':'Anatomical orientation')+'</h2><dl><dt>'+(isNl?'Lichaamsregio':'Body region')+'</dt><dd><a href="'+href(areaRel(area.id,lang))+'">'+escape(area[lang])+'</a></dd><dt>'+(isNl?'Modelcategorie':'Model category')+'</dt><dd>'+escape(layers[p.layer][lang])+'</dd></dl><section class="study-box"><h2>'+(isNl?'Oefen in het 3D-model':'Practise in the 3D model')+'</h2><p>'+escape(p.task[lang])+'</p><p>'+(isNl?'Open het 3D-model, draai naar een tweede aanzicht en probeer de structuur opnieuw te herkennen zonder naar de naam te kijken.':'Open the 3D model, rotate to a second view and try identifying the structure again without looking at its name.')+'</p></section><h2>'+(isNl?'Bestudeer hierna':'Study next')+'</h2>'+list(next,lang)+'<p><a href="'+href(indexRel(lang))+'">'+(isNl?'Bekijk alle individuele anatomiepagina’s':'Browse the anatomy atlas index')+'</a></p>';
    file(routes[lang],page({lang,routes,title,description,body,breadcrumbs:[{label:isNl?'Anatomiestructuren':'Anatomy structures',url:href(indexRel(lang))},{label:area[lang],url:href(areaRel(area.id,lang))}]}));
  }
  // Self-marked practice pages use only matched, curated structures.
  const practice = (id,lang) => areaRel(id,lang)+(lang==='nl'?'oefenen/':'practice/');
  for(const area of areas) for(const lang of ['en','nl']) {
    const isNl=lang==='nl', routes={en:areaRel(area.id,'en'),nl:areaRel(area.id,'nl')};
    const ps=pages.filter(p=>p.area===area.id);
    let practiceLink = '';
    if (ps.length >= 3) {
      const exerciseRoutes = {en:practice(area.id,'en'),nl:practice(area.id,'nl')};
      const title = area[lang]+(isNl?' – anatomie oefenen':' – anatomy practice');
      const description = (isNl?'Noem de Latijnse naam van elke structuur en controleer je antwoord in 3D. ':'Recall each structure’s Latin name and check your answer in 3D. ')+area[lang]+' · '+ps.length+(isNl?' vragen':' questions');
      const exercises = ps.map((p,i)=>{
        const clue = p.desc[lang];
        const answer = p.names[lang];
        const model = new URL(viewer);
        model.searchParams.set('structure',p.matches[0].id);
        model.searchParams.set('q',p.latin);
        const prompt = isNl?'Welke Latijnse term hoort bij ':'What is the Latin term for ';
        return '<article><h2>'+(i+1)+'. '+prompt+escape(answer)+'?</h2><details><summary style="cursor:pointer;padding:12px 0">'+(isNl?'Toon antwoord':'Reveal answer')+'</summary><strong lang="la">'+escape(p.latin)+'</strong><p>'+escape(clue)+'</p><p>'+escape(p.task[lang])+'</p><a href="'+escape(href(rel(p.slug,lang)))+'">'+escape(answer)+'</a> · <a href="'+escape(model.href)+'">'+(isNl?'Bekijk in 3D':'View in 3D')+'</a></details></article>';
      }).join('');
      file(exerciseRoutes[lang],page({lang,routes:exerciseRoutes,title,description,body:'<p>'+escape(description)+'</p>'+exercises,breadcrumbs:[{label:area[lang],url:href(routes[lang])}]}));
      practiceLink = '<p><a class="cta" href="'+escape(href(exerciseRoutes[lang]))+'">'+escape(title)+'</a></p>';
    }
    const grouped=Object.keys(layers).map(l=>{const selected=ps.filter(p=>p.layer===l);return selected.length?'<h2><a href="'+escape(href(layerRel(l,lang)))+'">'+escape(layers[l][lang])+'</a></h2>'+list(selected,lang):'';}).join('');
    const body='<p>'+escape(area.text[lang])+'</p><p><a class="cta" href="'+viewer+'">'+(isNl?'Open de gratis 3D-atlas':'Open the free 3D anatomy atlas')+'</a></p>'+practiceLink+grouped+'<h2>'+(isNl?'Andere lichaamsregio’s':'Other body regions')+'</h2><ul>'+areaLinks(lang)+'</ul>';
    file(routes[lang],page({lang,routes,title:area[lang]+(isNl?' in 3D':' in 3D'),description:area.text[lang],body,breadcrumbs:[{label:isNl?'Anatomiestructuren':'Anatomy structures',url:href(indexRel(lang))}]}));
  }
  // System indexes are generated only when there are real model-backed guides to link.
  for (const layer of Object.keys(layers)) {
    const selected = pages.filter(p => p.layer === layer);
    if (!selected.length) continue;
    for (const lang of ['en','nl']) {
      const isNl = lang === 'nl', routes = {en:layerRel(layer,'en'),nl:layerRel(layer,'nl')};
      const title = layers[layer][lang] + (isNl ? ' in 3D' : ' in 3D');
      const description = isNl
        ? 'Bekijk '+layers[layer].nl.toLowerCase()+' in de interactieve anatomieatlas en oefen per lichaamsregio.'
        : 'Explore '+layers[layer].en.toLowerCase()+' in the interactive anatomy atlas and practise by body region.';
      const groups = areas.map(area => {
        const items = selected.filter(p=>p.area===area.id).sort((a,b)=>a.names[lang].localeCompare(b.names[lang]));
        return items.length ? '<h2><a href="'+escape(href(areaRel(area.id,lang)))+'">'+escape(area[lang])+'</a></h2>'+list(items,lang) : '';
      }).join('');
      const body = '<p>'+escape(description)+'</p><p><a class="cta" href="'+escape(viewer)+'">'+(isNl?'Open de 3D-atlas':'Open the 3D atlas')+'</a></p>'+groups;
      file(routes[lang],page({lang,routes,title,description,body,breadcrumbs:[{label:isNl?'Anatomiestructuren':'Anatomy structures',url:href(indexRel(lang))}]}));
    }
  }
  for(const lang of ['en','nl']) {
    const isNl=lang==='nl',routes={en:indexRel('en'),nl:indexRel('nl')};
    const glossary = {en:'anatomy/glossary/',nl:'nl/anatomie/woordenboek/'};
    const dictionaryTitle = isNl?'Anatomisch woordenboek Nederlands – Latijn – Engels':'Anatomy glossary English – Latin – Dutch';
    const letters = new Map();
    for (const item of [...pages].sort((a,b)=>a.names[lang].localeCompare(b.names[lang],lang))) {
      const initial = item.names[lang][0].toUpperCase();
      if (!letters.has(initial)) letters.set(initial,[]);
      letters.get(initial).push(item);
    }
    const alphabet = [...letters.keys()].map(c=>'<a style="display:inline-block;padding:12px" href="#letter-'+encodeURIComponent(c)+'">'+escape(c)+'</a>').join('');
    const other = isNl?'en':'nl';
    const dictionary = [...letters].map(([c,items])=>'<h2 id="letter-'+escape(c)+'">'+escape(c)+'</h2><dl>'+items.map(p=>
      '<dt><a href="'+escape(href(rel(p.slug,lang)))+'">'+escape(p.names[lang])+'</a></dt><dd><span lang="la">'+escape(p.latin)+'</span> · <span lang="'+other+'">'+escape(p.names[other])+'</span><p>'+escape(p.desc[lang])+'</p></dd>').join('')+'</dl>').join('');
    const intro = isNl?'Zoek op Nederlandse naam en bekijk de Latijnse en Engelse termen. Open een begrip voor de 3D-weergave en oefenopdracht.':'Look up an English name to find the Latin and Dutch terms. Open a term for its 3D view and practice activity.';
    file(glossary[lang],page({lang,routes:glossary,title:dictionaryTitle,description:intro,body:'<p>'+escape(intro)+'</p><nav aria-label="A–Z">'+alphabet+'</nav>'+dictionary,breadcrumbs:[{label:isNl?'Anatomische structuren':'Anatomy structures',url:href(indexRel(lang))}]}));
    const body='<p><a href="'+escape(href(glossary[lang]))+'">'+escape(dictionaryTitle)+'</a></p><p>'+(isNl?'Zoek een bot, spier, zenuw, bloedvat, orgaan of gewricht. Elke gids bevat een directe link naar het anatomische model en een ruimtelijke studieoefening.':'Find a bone, muscle, nerve, blood vessel, organ or joint. Each guide includes a direct 3D model link and a spatial study exercise.')+'</p><p><a class="cta" href="'+viewer+'">'+(isNl?'Open interactieve atlas':'Open interactive atlas')+'</a></p><h2>'+(isNl?'Per lichaamsregio':'By body region')+'</h2><ul>'+areaLinks(lang)+'</ul>'+Object.keys(layers).map(l=>{const selected=pages.filter(p=>p.layer===l).sort((a,b)=>a.names[lang].localeCompare(b.names[lang]));return selected.length?'<h2><a href="'+escape(href(layerRel(l,lang)))+'">'+escape(layers[l][lang])+'</a></h2>'+list(selected,lang):'';}).join('');
    file(routes[lang],page({lang,routes,title:isNl?'Anatomische structuren in 3D':'3D anatomy structure atlas',description:isNl?'Individuele anatomiepagina’s voor botten, spieren, zenuwen, bloedvaten, organen en gewrichten.':'Individual 3D anatomy study pages for bones, muscles, nerves, blood vessels, organs and joints.',body}));
  }
  console.log('Structure SEO: '+pages.length+' matched model structures, '+urls.length+' URLs');
  return {
    urls, count:pages.length,
    indexUrl:lang=>href(indexRel(lang)),
    links:lang=>'<ul>'+areaLinks(lang)+'</ul>',
    findLink:(id,name,lang)=>{const p=byId.get(id)??byName.get(normalize(name));return p?href(rel(p.slug,lang)):null;}
  };
}
