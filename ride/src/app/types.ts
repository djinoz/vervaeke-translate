export type EntryStatus = 'seed-current' | 'seed-candidate'
export type OriginConfidence = 'grounded' | 'provisional' | 'blank'

export interface SeedCorpusEntry {
  term: string
  slug: string
  target_language: string
  translation: string
  origin_background: string
  vervaeke_usage: string
  provenance: string[]
  source_note_title: string
  source_note_id: string
  source_link: string
  status: EntryStatus
  origin_confidence: OriginConfidence
  notes: string
}

export interface CorpusStats {
  totalEntries: number
  currentEntries: number
  candidateEntries: number
  entriesWithOrigin: number
  provisionalEntries: number
}
export type SuggestionStatus =
  | 'wait-click'
  | 'contender'
  | 'await-review'
  | 'current'
  | 'replaced'
  | 'rejected-unworthy'
  | 'hidden-inappropriate'
  | 'hidden-owner-deleted'

export type SuggestionKind = 'translation-improvement' | 'new-term'

export interface Suggestion {
  id: string
  kind: SuggestionKind
  termSlug: string
  sourceLanguage: string
  proposedSourceTerm: string
  normalizedSourceTerm: string
  proposedTargetLanguage: string
  proposedTranslation: string
  proposedOriginBackground: string
  proposedVervaekeUsage: string
  submitterNickname: string
  submitterEmailHash: string
  status: SuggestionStatus
  createdAt: string
  updatedAt: string
  lastModerationReason: string
}

export interface SuggestionSummary {
  id: string
  kind: SuggestionKind
  termSlug: string
  proposedSourceTerm: string
  proposedTargetLanguage: string
  previewSnippet: string
  submitterNickname: string
  status: SuggestionStatus
  createdAt: string
}

export interface SuggestionListPage {
  suggestions: SuggestionSummary[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ModerationEvent {
  id: string
  entityType: string
  entityId: string
  fromStatus: SuggestionStatus
  toStatus: SuggestionStatus
  actor: string
  reason: string
  createdAt: string
}

export interface StatusMeta {
  status: SuggestionStatus
  allowedNextStatuses: SuggestionStatus[]
}
