import { describe, expect, it } from 'vitest';
import type { PluginSnapshot } from '@fairground/runtime';
import { DEFAULT_SLUG, progressOf, stateFrom } from '../src/app/state';

const snapshot = (state: unknown): PluginSnapshot => ({
  schemaVersion: 1,
  savedAt: '2026-01-01T00:00:00Z',
  state,
  progress: { status: 'in-progress', label: 'stale' },
});

describe('Vervaeke Fairground state boundary', () => {
  it('drops unknown terms, deduplicates exploration, and preserves bounded drafts', () => {
    const state = stateFrom(snapshot({
      selectedSlug: 'removed-term',
      targetLanguage: 'french',
      explored: ['relevance-realization', 'relevance-realization', 'removed-term'],
      draft: { translation: 'x'.repeat(2500), ignored: 'not part of the schema' },
    }));

    expect(state.selectedSlug).toBe(DEFAULT_SLUG);
    expect(state.targetLanguage).toBe('french');
    expect(state.explored).toEqual(['relevance-realization']);
    expect(state.draft.translation).toHaveLength(2000);
    expect('ignored' in state.draft).toBe(false);
  });

  it('reports an unsaved draft as in-progress even before a term is explored', () => {
    const state = stateFrom(snapshot({ draft: { usage: 'A draft explanation' } }));
    expect(progressOf(state)).toMatchObject({ status: 'in-progress', completedUnits: 0 });
  });
});
