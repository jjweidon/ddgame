import { loadSequenceYear } from '@/server/sequenceRecap';
import { buildStory } from '@/utils/recap2026/buildStory';

export async function loadStory2026() {
  const [current, previous] = await Promise.all([loadSequenceYear(2026), loadSequenceYear(2025)]);
  return buildStory(2026, current, previous);
}
