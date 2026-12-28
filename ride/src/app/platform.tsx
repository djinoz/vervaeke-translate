// Bridge between the original Vervaeke Translate app and the Fairground plugin context. Replaces
// the app's own Firebase config, email-link auth, and HTTP submissions API: identity comes from the
// shell, browsing state lives in the plugin snapshot, and suggestions go through the plugin's own
// trusted Functions.
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { FairgroundPluginContext } from '@fairground/runtime';
import type {
  ModerationEvent,
  StatusMeta,
  Suggestion,
  SuggestionKind,
  SuggestionListPage,
  SuggestionStatus,
  SuggestionSummary,
} from './types';

export type Tab = 'translate' | 'activity' | 'moderator';

// Unsent suggestion text. Kept in the snapshot so a guest's draft survives signing in to send it.
export interface Draft {
  translation: string;
  origin: string;
  usage: string;
  newTerm: string;
  newTermLanguage: string;
  newTermTranslation: string;
  newTermOrigin: string;
  newTermUsage: string;
}

export const EMPTY_DRAFT: Draft = {
  translation: '',
  origin: '',
  usage: '',
  newTerm: '',
  newTermLanguage: '',
  newTermTranslation: '',
  newTermOrigin: '',
  newTermUsage: '',
};

export interface VtState {
  selectedSlug: string;
  targetLanguage: string;
  // Terms the user chose to look up, in first-seen order; drives progress.
  explored: string[];
  draft: Draft;
}

export class VtStore {
  private listeners = new Set<() => void>();

  constructor(
    private state: VtState,
    private readonly onChange: () => void,
  ) {}

  get snapshot(): VtState {
    return this.state;
  }

  replace(state: VtState): void {
    this.state = state;
    this.listeners.forEach((l) => l());
  }

  update(patch: Partial<VtState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
    this.onChange();
  }

  setDraft(patch: Partial<Draft>): void {
    this.update({ draft: { ...this.state.draft, ...patch } });
  }

  explore(slug: string): void {
    const explored = this.state.explored.includes(slug) ? this.state.explored : [...this.state.explored, slug];
    this.update({ selectedSlug: slug, explored });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export interface TranslationSuggestionPayload {
  termSlug: string;
  proposedTargetLanguage: string;
  proposedTranslation: string;
  proposedOriginBackground?: string;
  proposedVervaekeUsage?: string;
}

export interface NewTermPayload {
  proposedSourceTerm: string;
  sourceLanguage: string;
  proposedTranslation: string;
  proposedOriginBackground?: string;
  proposedVervaekeUsage?: string;
}

export interface ListFilters {
  kind?: SuggestionKind | '';
  status?: SuggestionStatus | '';
  termSlug?: string;
  page?: number;
  pageSize?: number;
  includeHidden?: boolean;
}

// Same operations as the original submissionsApi.ts, now as the plugin's own callables.
export function createApi(ctx: FairgroundPluginContext) {
  const call = <T,>(name: string, data: unknown = {}): Promise<T> => {
    if (!ctx.functions) return Promise.reject(new Error('Community features are unavailable.'));
    return ctx.functions.call<T>(name, data);
  };
  return {
    listSuggestions: (filters: ListFilters) => call<SuggestionListPage>('listSuggestions', filters),
    getStatusMeta: () => call<{ statuses: StatusMeta[] }>('statusMeta').then((d) => d.statuses),
    isModerator: () => call<{ moderator: boolean }>('moderatorCheck').then((d) => d.moderator),
    getSuggestion: (id: string) =>
      call<{ suggestion: Suggestion; moderationEvents: ModerationEvent[] }>('getSuggestion', { id }),
    transitionSuggestion: (id: string, status: SuggestionStatus, reason: string) =>
      call<{ suggestion: SuggestionSummary }>('transitionSuggestion', { id, status, reason }),
    deleteSuggestion: (id: string, reason: string) => call<{ ok: true }>('deleteSuggestion', { id, reason }),
    submitTranslation: (payload: TranslationSuggestionPayload) =>
      call<{ suggestion: SuggestionSummary }>('submitTranslation', payload),
    submitNewTerm: (payload: NewTermPayload) => call<{ suggestion: SuggestionSummary }>('submitNewTerm', payload),
  };
}

export type VtApi = ReturnType<typeof createApi>;

interface PlatformValue {
  ctx: FairgroundPluginContext;
  store: VtStore;
  api: VtApi;
}

const PlatformContext = createContext<PlatformValue | null>(null);

export function PlatformProvider({ children, ...value }: PlatformValue & { children: ReactNode }) {
  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}

export function usePlatform(): PlatformValue {
  const value = useContext(PlatformContext);
  if (!value) throw new Error('usePlatform outside PlatformProvider');
  return value;
}

export function useVtState(): VtState {
  const { store } = usePlatform();
  return useSyncExternalStore(store.subscribe, () => store.snapshot);
}
