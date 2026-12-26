export interface CoverArtPreset {
  id: string;
  name: string;
  background: string;
  orbA: string;
  orbB: string;
  accentLine: string;
}

/**
 * 12 curated, 100% offline Apple/Craft-inspired atmospheric gradient artworks.
 * Instant load, zero external requests, crisp in both Light and Dark themes.
 */
export const COVER_ART_PRESETS: CoverArtPreset[] = [
  {
    id: 'dawn',
    name: 'Dawn',
    background: 'linear-gradient(135deg, #fde68a 0%, #fca5a5 52%, #c084fc 100%)',
    orbA: 'rgba(255, 255, 255, 0.45)',
    orbB: 'rgba(244, 114, 182, 0.35)',
    accentLine: 'rgba(255, 255, 255, 0.5)',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 55%, #1e1b4b 100%)',
    orbA: 'rgba(125, 211, 252, 0.45)',
    orbB: 'rgba(99, 102, 241, 0.4)',
    accentLine: 'rgba(224, 242, 254, 0.4)',
  },
  {
    id: 'forest',
    name: 'Forest',
    background: 'linear-gradient(135deg, #34d399 0%, #059669 52%, #064e3b 100%)',
    orbA: 'rgba(167, 243, 208, 0.4)',
    orbB: 'rgba(16, 185, 129, 0.35)',
    accentLine: 'rgba(209, 250, 229, 0.4)',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    background: 'linear-gradient(135deg, #2dd4bf 0%, #6366f1 55%, #7e22ce 100%)',
    orbA: 'rgba(153, 246, 228, 0.42)',
    orbB: 'rgba(192, 132, 252, 0.4)',
    accentLine: 'rgba(255, 255, 255, 0.38)',
  },
  {
    id: 'ember',
    name: 'Ember',
    background: 'linear-gradient(135deg, #fb923c 0%, #e11d48 58%, #4c0519 100%)',
    orbA: 'rgba(254, 215, 170, 0.42)',
    orbB: 'rgba(251, 113, 133, 0.35)',
    accentLine: 'rgba(255, 237, 213, 0.4)',
  },
  {
    id: 'dusk',
    name: 'Dusk',
    background: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 50%, #1e1b4b 100%)',
    orbA: 'rgba(224, 231, 255, 0.42)',
    orbB: 'rgba(165, 180, 252, 0.32)',
    accentLine: 'rgba(238, 242, 255, 0.38)',
  },
  {
    id: 'sand',
    name: 'Sand',
    background: 'linear-gradient(135deg, #fef3c7 0%, #f59e0b 60%, #92400e 100%)',
    orbA: 'rgba(255, 251, 235, 0.5)',
    orbB: 'rgba(251, 191, 36, 0.35)',
    accentLine: 'rgba(255, 255, 255, 0.45)',
  },
  {
    id: 'mist',
    name: 'Mist',
    background: 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 55%, #334155 100%)',
    orbA: 'rgba(255, 255, 255, 0.48)',
    orbB: 'rgba(148, 163, 184, 0.35)',
    accentLine: 'rgba(248, 250, 252, 0.42)',
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    background: 'linear-gradient(135deg, #67e8f9 0%, #06b6d4 52%, #155e75 100%)',
    orbA: 'rgba(207, 250, 254, 0.48)',
    orbB: 'rgba(34, 211, 238, 0.35)',
    accentLine: 'rgba(236, 254, 255, 0.4)',
  },
  {
    id: 'blossom',
    name: 'Blossom',
    background: 'linear-gradient(135deg, #fbcfe8 0%, #f472b6 54%, #9d174d 100%)',
    orbA: 'rgba(255, 241, 242, 0.48)',
    orbB: 'rgba(249, 168, 212, 0.35)',
    accentLine: 'rgba(255, 255, 255, 0.42)',
  },
  {
    id: 'alpine',
    name: 'Alpine',
    background: 'linear-gradient(135deg, #bae6fd 0%, #64748b 56%, #0f172a 100%)',
    orbA: 'rgba(240, 249, 255, 0.48)',
    orbB: 'rgba(148, 163, 184, 0.32)',
    accentLine: 'rgba(224, 242, 254, 0.38)',
  },
  {
    id: 'twilight',
    name: 'Twilight',
    background: 'linear-gradient(135deg, #c084fc 0%, #db2777 56%, #3b0764 100%)',
    orbA: 'rgba(243, 232, 255, 0.42)',
    orbB: 'rgba(244, 114, 182, 0.35)',
    accentLine: 'rgba(250, 245, 255, 0.38)',
  },
];

export function getCoverArt(coverId?: string, fallbackSeed?: string): CoverArtPreset {
  if (coverId) {
    const found = COVER_ART_PRESETS.find((c) => c.id === coverId);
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
