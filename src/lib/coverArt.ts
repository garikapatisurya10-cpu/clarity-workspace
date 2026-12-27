export interface CoverArtPreset {
  id: string;
  name: string;
  imageFile: string;
  fallbackBg: string;
}

/**
 * 12 curated, 100% offline dark matte non-physical editorial textures.
 * Zero neon, zero landmarks, 0ms local load across Web, PWA, Mobile & macOS.
 */
export const COVER_ART_PRESETS: CoverArtPreset[] = [
  { id: 'obsidian-ink', name: 'Obsidian Ink', imageFile: 'covers/obsidian-ink.webp', fallbackBg: '#141822' },
  { id: 'midnight-linen', name: 'Midnight Linen', imageFile: 'covers/midnight-linen.webp', fallbackBg: '#141e30' },
  { id: 'espresso-velvet', name: 'Espresso Velvet', imageFile: 'covers/espresso-velvet.webp', fallbackBg: '#241814' },
  { id: 'slate-silk', name: 'Slate Silk', imageFile: 'covers/slate-silk.webp', fallbackBg: '#1e242c' },
  { id: 'forest-pigment', name: 'Forest Pigment', imageFile: 'covers/forest-pigment.webp', fallbackBg: '#102018' },
  { id: 'burgundy-lacquer', name: 'Burgundy Lacquer', imageFile: 'covers/burgundy-lacquer.webp', fallbackBg: '#261018' },
  { id: 'smoked-bronze', name: 'Smoked Bronze', imageFile: 'covers/smoked-bronze.webp', fallbackBg: '#241c12' },
  { id: 'charcoal-plaster', name: 'Charcoal Plaster', imageFile: 'covers/charcoal-plaster.webp', fallbackBg: '#1a1a1e' },
  { id: 'indigo-wash', name: 'Indigo Wash', imageFile: 'covers/indigo-wash.webp', fallbackBg: '#16172c' },
  { id: 'umber-stone', name: 'Umber Stone', imageFile: 'covers/umber-stone.webp', fallbackBg: '#241c18' },
  { id: 'graphite-fold', name: 'Graphite Fold', imageFile: 'covers/graphite-fold.webp', fallbackBg: '#161b1f' },
  { id: 'noir-mist', name: 'Noir Mist', imageFile: 'covers/noir-mist.webp', fallbackBg: '#191520' },
];

/** Backward-compatible mapping from v1 bright gradient IDs to v2 dark editorial textures */
const LEGACY_MAP: Record<string, string> = {
  dawn: 'smoked-bronze',
  ocean: 'midnight-linen',
  forest: 'forest-pigment',
  aurora: 'indigo-wash',
  ember: 'burgundy-lacquer',
  dusk: 'obsidian-ink',
  sand: 'umber-stone',
  mist: 'slate-silk',
  lagoon: 'graphite-fold',
  blossom: 'noir-mist',
  alpine: 'charcoal-plaster',
  twilight: 'espresso-velvet',
};

export function getCoverImageUrl(preset: CoverArtPreset): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}${preset.imageFile}`;
}

export function getCoverArt(coverId?: string, fallbackSeed?: string): CoverArtPreset {
  if (coverId) {
    const mappedId = LEGACY_MAP[coverId] ?? coverId;
    const found = COVER_ART_PRESETS.find((c) => c.id === mappedId);
    if (found) return found;
  }
  if (fallbackSeed) {
    let hash = 0;
    for (let i = 0; i < fallbackSeed.length; i++) {
      hash = (hash * 31 + fallbackSeed.charCodeAt(i)) >>> 0;
    }
    return COVER_ART_PRESETS[hash % COVER_ART_PRESETS.length];
  }
  return COVER_ART_PRESETS[0];
}

export function getRandomCoverId(): string {
  const index = Math.floor(Math.random() * COVER_ART_PRESETS.length);
  return COVER_ART_PRESETS[index].id;
}
