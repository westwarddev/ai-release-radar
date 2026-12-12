// Feste Bezeichnungen: Kategorien, Release-Arten, Wichtigkeit, Firmen-Kürzel
import type { IconName } from '@/components/Icon';

export type Category = 'language' | 'image' | 'video' | 'audio' | 'agents' | 'other';
export type ReleaseType = 'new_model' | 'model_update' | 'product';

export const CATEGORIES: { id: Category; label: string; icon: IconName }[] = [
  { id: 'language', label: 'Language', icon: 'language' },
  { id: 'image', label: 'Image', icon: 'image' },
  { id: 'video', label: 'Video', icon: 'video' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'agents', label: 'Agents', icon: 'agents' },
  { id: 'other', label: 'Sonstiges', icon: 'other' },
];

export const ALL_CATEGORY_IDS: Category[] = CATEGORIES.map((c) => c.id);

export function categoryMeta(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const RELEASE_TYPE_LABEL: Record<ReleaseType, string> = {
  new_model: 'Neues Modell',
  model_update: 'Update',
  product: 'Produkt',
};

export function importanceLabel(importance: number): string {
  if (importance >= 5) return 'Flaggschiff';
  if (importance === 4) return 'Wichtig';
  return 'Relevant';
}

const MONOGRAMS: Record<string, string> = {
  openai: 'OA',
  anthropic: 'AN',
  'google-deepmind': 'GD',
  'meta-ai': 'MA',
  midjourney: 'MJ',
  runway: 'RW',
  'black-forest-labs': 'BFL',
  mistral: 'MI',
  xai: 'xAI',
  deepseek: 'DS',
  qwen: 'QW',
  elevenlabs: 'EL',
};

export function monogram(companyId: string, name?: string): string {
  if (MONOGRAMS[companyId]) return MONOGRAMS[companyId];
  const words = (name ?? companyId).split(/[\s-]+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}
