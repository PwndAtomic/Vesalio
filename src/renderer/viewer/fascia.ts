// Fascia, aponeuroses, retinacula, tendons, tendon sheaths, ligaments of the muscle model, septa, membranes, bursae: connective tissue that is part of the muscle model but is not a muscle.
// They have their own switch under the muscle layer (tools.fascia) and stay hidden until it is on; a selected one always shows.
// The rules match whole words only, so muscles such as "Tensor fasciae latae" are never taken for fascia.

// Latin names start with the kind of tissue (Fascia lata, Retinaculum musculorum flexorum, Bursa subacromialis, Vagina tendinis ..., Tractus iliotibialis, Tendo calcaneus, Septum intermusculare).
const LATIN = /^(fascia|fasciae|aponeurosis|aponeuroses|retinaculum|retinacula|bursa|bursae|vagina|vaginae|septum|septa|raphe|linea alba|linea semilunaris|tractus|galea aponeurotica|tendo|tendines|tendinis|intersectio|intersectiones|membrana|ligamentum|ligamenta|lamina|arcus tendineus|arcus tendinei|annulus|trochlea|retinacul)\b/i;
// English mesh names of Z-Anatomy (Antebrachial fascia, Extensor retinaculum of wrist, Subacromial bursa, Tendon sheath of ..., Iliotibial tract, Tendon of ..., Tendinous intersection of ...).
const ENGLISH = /\b(fascia|fascial|retinaculum|retinacula|aponeurosis|aponeuroses|bursae?|raphe|linea alba|linea semilunaris|iliotibial tract|galea aponeurotica|tendon|tendons|tendinous|tendon sheath|fibrous sheath|synovial sheath|intermuscular septum|septum|septa|rectus sheath|membrane|ligament|ligaments|lamina|pulley|annular|tendinous arch)\b/i;

export function isFasciaLike(s: { latin: string; meshName?: string }): boolean {
  const latin = (s.latin ?? '').replace(/^[\s(]+|[\s)]+$/g, '');
  if (LATIN.test(latin)) return true;
  const english = (s.meshName ?? '').replace(/[_.]+/g, ' ').trim();
  return english.length > 0 && ENGLISH.test(english);
}
