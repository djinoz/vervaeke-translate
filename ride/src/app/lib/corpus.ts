import seedCorpus from '../../data/vervaeke_seed_corpus.json'
import sourceLanguages from '../../data/source_languages.json'
import type { CorpusStats, SeedCorpusEntry } from '../types'

const rawEntries = seedCorpus as SeedCorpusEntry[]

export const seedCorpusEntries: SeedCorpusEntry[] = rawEntries.map((entry) => ({
  ...entry,
  provenance: Array.isArray(entry.provenance) ? entry.provenance : [String(entry.provenance)],
}))

// Derived from the original repo's firestore_bundle.json (its only use in the app).
export const sourceLanguageOptions: string[] = sourceLanguages

export const seedCorpusStats: CorpusStats = {
  totalEntries: seedCorpusEntries.length,
  currentEntries: seedCorpusEntries.filter((entry) => entry.status === 'seed-current').length,
  candidateEntries: seedCorpusEntries.filter((entry) => entry.status === 'seed-candidate').length,
  entriesWithOrigin: seedCorpusEntries.filter((entry) => entry.origin_background.trim().length > 0).length,
  provisionalEntries: seedCorpusEntries.filter((entry) => entry.origin_confidence === 'provisional').length,
}

export const targetLanguageOptions = [
  { value: 'plain-english', label: 'Plain English' },
  { value: 'fr', label: 'French (later)' },
  { value: 'de', label: 'German (later)' },
  { value: 'platonic-mentor', label: 'Platonic mentor (later)' },
] as const
