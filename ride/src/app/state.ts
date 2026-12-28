import type { PluginSnapshot, ProgressSummary } from '@fairground/runtime';
import { seedCorpusEntries } from './lib/corpus';
import { EMPTY_DRAFT, type Draft, type VtState } from './platform';

export const KNOWN = new Set(seedCorpusEntries.map((entry) => entry.slug));
export const DEFAULT_SLUG = KNOWN.has('meaning-crisis') ? 'meaning-crisis' : seedCorpusEntries[0]!.slug;

export function emptyState(): VtState {
  return { selectedSlug: DEFAULT_SLUG, targetLanguage: 'plain-english', explored: [], draft: { ...EMPTY_DRAFT } };
}

function draftFrom(raw: unknown): Draft {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const draft = { ...EMPTY_DRAFT };
  for (const key of Object.keys(draft) as (keyof Draft)[]) {
    if (typeof value[key] === 'string') draft[key] = (value[key] as string).slice(0, 2000);
  }
  return draft;
}

// The adapter owns the boundary between opaque shell snapshots and valid app state.
export function stateFrom(snapshot: PluginSnapshot | undefined): VtState {
  const raw = snapshot?.state;
  if (!raw || typeof raw !== 'object') return emptyState();
  const candidate = raw as Partial<VtState>;
  const explored = Array.isArray(candidate.explored)
    ? candidate.explored.filter((slug): slug is string => typeof slug === 'string' && KNOWN.has(slug))
    : [];
  return {
    selectedSlug: typeof candidate.selectedSlug === 'string' && KNOWN.has(candidate.selectedSlug)
      ? candidate.selectedSlug
      : DEFAULT_SLUG,
    targetLanguage: typeof candidate.targetLanguage === 'string' ? candidate.targetLanguage : 'plain-english',
    explored: [...new Set(explored)],
    draft: draftFrom(candidate.draft),
  };
}

export function progressOf(state: VtState): ProgressSummary {
  const done = state.explored.length;
  const drafting = Object.values(state.draft).some((value) => value.trim() !== '');
  return {
    status: done >= seedCorpusEntries.length ? 'complete' : done > 0 || drafting ? 'in-progress' : 'not-started',
    percent: Math.round((done / seedCorpusEntries.length) * 100),
    label: `${done} of ${seedCorpusEntries.length} terms explored`,
    completedUnits: done,
    totalUnits: seedCorpusEntries.length,
  };
}
