// "Structure of the day": the same structure all day, a different one tomorrow. No network, no storage.
export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function hash(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

export function structureOfTheDay<T extends { id: string; difficulty: string }>(structures: T[], date: Date): T | null {
  if (structures.length === 0) return null;
  const easy = structures.filter((s) => s.difficulty === 'beginner');
  const pool = [...(easy.length >= 10 ? easy : structures)].sort((a, b) => (a.id < b.id ? -1 : 1));
  return pool[hash(dayKey(date)) % pool.length];
}
