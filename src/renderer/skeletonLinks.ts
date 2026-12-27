// Links between bones, joints, ligaments and muscles for the info panel.
// Two sources, kept apart and labelled: the 3D model itself (which structures a joint is made of, `members`) and Wikidata (CC0), read from the LOCAL file
// data-wikidata/skeleton.json made by scripts/wikidata-skeleton.mjs. No live requests; nothing here is checked by an anatomist, and the panel says so.
export type LinkKey = 'muscles' | 'ligaments' | 'joints' | 'bones';
export type LinkRole = 'origin' | 'insertion' | 'both';
export interface LinkItem { id: string; role?: LinkRole }
export interface LinkGroup { key: LinkKey; items: LinkItem[]; source: 'wikidata' | 'model' | 'both' }
type Lists = Record<string, string[]>;
type RoleLists = Record<string, LinkItem[]>;
export interface SkeletonPack {
  retrieved: string;
  ligamentBones: Lists; boneLigaments: Lists; ligamentJoints: Lists; jointLigaments: Lists; muscleJoints: Lists; jointMuscles: Lists;
  muscleBones: RoleLists; boneMuscles: RoleLists;
}
/** What the app knows about its own structures. */
export interface LinkLocal {
  has(id: string): boolean;
  layerOf(id: string): string | undefined;
  membersOf(id: string): string[];
  jointsOf(id: string): string[];
}

export const LINK_TEXT = {
  nl: { title: 'Verbindingen', muscles: 'Spieren', ligaments: 'Ligamenten', joints: 'Gewrichten', bones: 'Botten', origin: 'origo', insertion: 'insertio', both: 'origo en insertio', all: 'Toon alle', mark: 'Markeer in 3D', clear: 'Markering wissen', fromModel: 'uit het model', fromWikidata: 'Wikidata', fromBoth: 'model en Wikidata', modelOnly: 'Uit het 3D-model zelf' },
  en: { title: 'Connections', muscles: 'Muscles', ligaments: 'Ligaments', joints: 'Joints', bones: 'Bones', origin: 'origin', insertion: 'insertion', both: 'origin and insertion', all: 'Show all', mark: 'Mark in 3D', clear: 'Clear marking', fromModel: 'from the model', fromWikidata: 'Wikidata', fromBoth: 'model and Wikidata', modelOnly: 'From the 3D model itself' },
};

const idList = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length < 200) : []);
const ROLES = new Set(['origin', 'insertion', 'both']);
function lists(x: unknown): Lists {
  const out: Lists = {};
  if (x && typeof x === 'object') for (const [k, v] of Object.entries(x as Record<string, unknown>)) { const l = idList(v); if (l.length > 0) out[k] = l; }
  return out;
}
function roleLists(x: unknown): RoleLists {
  const out: RoleLists = {};
  if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      if (!Array.isArray(v)) continue;
      const items: LinkItem[] = [];
      for (const it of v) {
        if (!it || typeof it !== 'object') continue;
        const o = it as Record<string, unknown>;
        if (typeof o.id === 'string' && o.id.length > 0 && o.id.length < 200) items.push({ id: o.id, role: ROLES.has(String(o.role)) ? (o.role as LinkRole) : undefined });
      }
      if (items.length > 0) out[k] = items;
    }
  }
  return out;
}

/** Accepts only CC0 data (file level); every list is cleaned, anything that is not an id (or a known role) is dropped. */
export function validateSkeletonPack(x: unknown): SkeletonPack | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.license !== 'CC0-1.0') return null;
  return {
    retrieved: typeof o.retrieved === 'string' ? o.retrieved : '',
    ligamentBones: lists(o.ligamentBones), boneLigaments: lists(o.boneLigaments), ligamentJoints: lists(o.ligamentJoints), jointLigaments: lists(o.jointLigaments),
    muscleJoints: lists(o.muscleJoints), jointMuscles: lists(o.jointMuscles), muscleBones: roleLists(o.muscleBones), boneMuscles: roleLists(o.boneMuscles),
  };
}

let cached: Promise<SkeletonPack | null> | null = null;
/** Loads the local file once. Offline-safe: a missing file gives null. */
export function loadSkeleton(): Promise<SkeletonPack | null> {
  if (!cached) cached = fetch('data-wikidata/skeleton.json').then((r) => (r.ok ? (r.json() as Promise<unknown>) : null)).then(validateSkeletonPack).catch(() => null);
  return cached;
}
export function resetSkeletonCache(): void { cached = null; }

/** Merges what the model knows with what Wikidata says; a structure that is in both gets the source "both". Structures this app does not have are dropped. */
function merge(key: LinkKey, model: string[], wd: LinkItem[], local: LinkLocal): LinkGroup | null {
  const items = new Map<string, LinkItem>();
  const inModel = new Set<string>(), inWd = new Set<string>();
  for (const id of model) if (local.has(id)) { items.set(id, { id }); inModel.add(id); }
  for (const w of wd) if (local.has(w.id)) { const cur = items.get(w.id); items.set(w.id, { id: w.id, role: w.role ?? cur?.role }); inWd.add(w.id); }
  if (items.size === 0) return null;
  const source = inModel.size > 0 && inWd.size === 0 ? 'model' : inWd.size > 0 && inModel.size === 0 ? 'wikidata' : 'both';
  return { key, items: [...items.values()], source };
}

/** The groups to show for one structure; empty groups are left out. `pack` is null when Wikidata data is off or missing: only the model's own links remain. */
export function linkGroups(layer: string, id: string, pack: SkeletonPack | null, local: LinkLocal): LinkGroup[] {
  const plain = (m: Lists | undefined): LinkItem[] => (m?.[id] ?? []).map((x) => ({ id: x }));
  const roles = (m: RoleLists | undefined): LinkItem[] => m?.[id] ?? [];
  const jointsOfThis = (): string[] => local.jointsOf(id).filter((j) => local.layerOf(j) === 'joints');
  const members = (layerId: string): string[] => local.membersOf(id).filter((m) => local.layerOf(m) === layerId);
  const out: (LinkGroup | null)[] = [];
  if (layer === 'skeleton') {
    out.push(merge('muscles', [], roles(pack?.boneMuscles), local), merge('ligaments', [], plain(pack?.boneLigaments), local), merge('joints', jointsOfThis(), [], local));
  } else if (layer === 'joints') {
    out.push(merge('bones', members('skeleton'), [], local), merge('ligaments', members('ligaments'), plain(pack?.jointLigaments), local), merge('muscles', [], plain(pack?.jointMuscles), local));
  } else if (layer === 'muscles') {
    out.push(merge('bones', [], roles(pack?.muscleBones), local), merge('joints', [], plain(pack?.muscleJoints), local));
  } else if (layer === 'ligaments') {
    out.push(merge('bones', [], plain(pack?.ligamentBones), local), merge('joints', jointsOfThis(), plain(pack?.ligamentJoints), local));
  }
  return out.filter((g): g is LinkGroup => g !== null);
}
