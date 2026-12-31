// Ported from vervaeke-translate/src/App.tsx. Changes: selected term and target language live in
// the plugin snapshot, tabs and terms are Fairground sub-routes (/term/:slug, /activity,
// /moderate), and the moderator tab is offered only to moderators.
import { useEffect, useMemo, useState } from 'react'

import ActivityView from './components/ActivityView'
import EdgePortrait from './components/EdgePortrait'
import { ModerationPanel } from './components/ModerationPanel'
import SubmitSuggestionForm from './components/SubmitSuggestionForm'
import { seedCorpusEntries, seedCorpusStats, targetLanguageOptions } from './lib/corpus'
import { searchCorpus } from './lib/search'
import { usePlatform, useVtState, type Tab } from './platform'
import type { SeedCorpusEntry } from './types'

const TYPEAHEAD_LIMIT = 8
const bySlug = new Map(seedCorpusEntries.map((entry) => [entry.slug, entry]))
const biasLinksByTerm: Record<string, { label: string; href: string }[]> = {
  'relevance-realization': [
    { label: 'Practise this lens: Availability bias', href: '/x/bias-garden/flower/availability' },
    { label: 'Explore the Great Idea: Truth (94)', href: '/x/syntopicon-explorer/idea/truth' },
    { label: 'Explore the Great Idea: Knowledge (43)', href: '/x/syntopicon-explorer/idea/knowledge' },
    { label: 'Explore the Great Idea: Science (83)', href: '/x/syntopicon-explorer/idea/science' },
    { label: 'Explore the Great Idea: Wisdom (101)', href: '/x/syntopicon-explorer/idea/wisdom' },
  ],
  'salience-landscape': [{ label: 'Practise this lens: Availability bias', href: '/x/bias-garden/flower/availability' }],
  'cognitive-fluency': [{ label: 'Practise this lens: Availability bias', href: '/x/bias-garden/flower/availability' }],
}

function tabFromRoute(subRoute: string): { tab: Tab; slug?: string } {
  if (subRoute === '/activity') return { tab: 'activity' }
  if (subRoute === '/moderate') return { tab: 'moderator' }
  const term = /^\/term\/([a-z0-9-]+)$/.exec(subRoute)
  return { tab: 'translate', slug: term && bySlug.has(term[1]!) ? term[1] : undefined }
}

export function App() {
  const { ctx, store, api } = usePlatform()
  const { selectedSlug, targetLanguage: selectedTargetLanguage } = useVtState()
  const initial = useMemo(() => tabFromRoute(ctx.navigation.subRoute), [ctx])
  const [tab, setTabState] = useState<Tab>(initial.tab)
  const [isModerator, setIsModerator] = useState(false)

  useEffect(() => {
    if (initial.slug && initial.slug !== store.snapshot.selectedSlug) store.explore(initial.slug)
  }, [initial, store])

  useEffect(() => {
    if (ctx.user.kind !== 'signed-in') return
    let live = true
    api.isModerator().then((m) => live && setIsModerator(m), () => {})
    return () => {
      live = false
    }
  }, [api, ctx.user.kind])

  const selectedTerm = bySlug.get(selectedSlug)?.term ?? ''
  const [query, setQuery] = useState(selectedTerm)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  // A reset or conflict resolution can replace the selected term from outside.
  useEffect(() => {
    setQuery(selectedTerm)
  }, [selectedTerm])

  const filteredEntries = useMemo(() => searchCorpus(seedCorpusEntries, query), [query])
  const dropdownEntries = filteredEntries.slice(0, TYPEAHEAD_LIMIT)

  const selectedEntry =
    filteredEntries.find((entry) => entry.slug === selectedSlug) ?? filteredEntries[0] ?? null

  const setTab = (next: Tab) => {
    setTabState(next)
    ctx.navigation.setSubRoute(
      next === 'activity' ? '/activity' : next === 'moderator' ? '/moderate' : `/term/${store.snapshot.selectedSlug}`,
    )
  }

  const handleEntrySelect = (entry: SeedCorpusEntry) => {
    store.explore(entry.slug)
    ctx.navigation.setSubRoute(`/term/${entry.slug}`)
    setQuery(entry.term)
    setIsDropdownOpen(false)
  }

  return (
    <main className="app-shell">
      <EdgePortrait />
      <header className="app-header">
        <div>
          <h1>Vervaeke Translate</h1>
          <div className="header-subtitle-row">
            <p className="header-subtitle">Translate Vervaeke into words a normal human can parse.</p>
            <a
              className="header-why-link"
              href="https://djinoz.substack.com/p/vervaeke-translate"
              target="_blank"
              rel="noreferrer"
            >
              Why?
            </a>
          </div>
        </div>

        <div className="header-stats" aria-label="Corpus summary">
          <span>{seedCorpusStats.totalEntries} terms</span>
          <span>{seedCorpusStats.entriesWithOrigin} with origin/background</span>
        </div>

        <div className="app-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'translate'}
            className={tab === 'translate' ? 'app-tab active' : 'app-tab'}
            onClick={() => setTab('translate')}
          >
            Translate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activity'}
            className={tab === 'activity' ? 'app-tab active' : 'app-tab'}
            onClick={() => setTab('activity')}
          >
            Activity
          </button>
        </div>
      </header>

      {tab === 'activity' ? <ActivityView /> : null}

      {tab === 'moderator' ? <ModerationPanel isModerator={isModerator} /> : null}

      <section className="translate-card" style={tab !== 'translate' ? { display: 'none' } : undefined}>
        <div className="translate-toolbar">
          <label className="toolbar-field toolbar-search">
            <span>Search terms</span>
            <div className="typeahead-shell">
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setIsDropdownOpen(true)
                }}
                onFocus={() => setIsDropdownOpen(true)}
                onBlur={() => {
                  window.setTimeout(() => setIsDropdownOpen(false), 120)
                }}
                placeholder="Try logos, relevance realization, religio, supersalient…"
              />

              {isDropdownOpen && dropdownEntries.length > 0 ? (
                <div className="typeahead-dropdown" role="listbox" aria-label="Matching Vervaeke terms">
                  {dropdownEntries.map((entry) => (
                    <button
                      key={entry.slug}
                      className={entry.slug === selectedEntry?.slug ? 'typeahead-option active' : 'typeahead-option'}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        handleEntrySelect(entry)
                      }}
                      type="button"
                    >
                      <span className="typeahead-option-head">
                        <strong>{entry.term}</strong>
                        <span className={entry.status === 'seed-current' ? 'badge current' : 'badge candidate'}>
                          {entry.status === 'seed-current' ? 'current' : 'candidate'}
                        </span>
                      </span>
                    </button>
                  ))}
                  {filteredEntries.length > TYPEAHEAD_LIMIT ? (
                    <p className="typeahead-footer">Showing {TYPEAHEAD_LIMIT} of {filteredEntries.length} matches</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </label>

          <label className="toolbar-field toolbar-target">
            <span>Translate to</span>
            <select
              value={selectedTargetLanguage}
              onChange={(event) => store.update({ targetLanguage: event.target.value })}
            >
              {targetLanguageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <section className="translate-window result-window" aria-label="Translation result">
          <div className="window-header">
            <span className="window-label">
              {targetLanguageOptions.find((option) => option.value === selectedTargetLanguage)?.label ??
                'Plain English'}
            </span>
            {selectedEntry ? (
              <div className="badge-stack">
                <span className={selectedEntry.status === 'seed-current' ? 'badge current' : 'badge candidate'}>
                  {selectedEntry.status === 'seed-current' ? 'current' : 'candidate'}
                </span>
                <span
                  className={
                    selectedEntry.origin_confidence === 'grounded'
                      ? 'badge grounded'
                      : selectedEntry.origin_confidence === 'provisional'
                        ? 'badge provisional'
                        : 'badge blank'
                  }
                >
                  {selectedEntry.origin_confidence}
                </span>
              </div>
            ) : null}
          </div>

          {selectedEntry ? (
            <>
              <article className="translation-surface primary-surface">
                <p className="translation-copy">{selectedEntry.translation}</p>
              </article>

              <div className="detail-grid">
                <article className="translation-surface detail-surface">
                  <div className="detail-heading-row">
                    <p className="panel-label">Origin / background</p>
                    <span
                      className="info-dot"
                      title="This explains where the term comes from historically or philosophically, so Vervaeke’s wording doesn’t look like it came out of nowhere."
                      aria-label="Why origin/background matters"
                    >
                      ?
                    </span>
                  </div>
                  <p>
                    {selectedEntry.origin_background ||
                      'Not filled yet for this term. The schema supports it; the explanation just still needs tightening.'}
                  </p>
                </article>

                <article className="translation-surface detail-surface">
                  <p className="panel-label">Vervaeke usage</p>
                  <p>
                    {selectedEntry.vervaeke_usage ||
                      'Not filled yet for this term. This space is for how Vervaeke bends, revives, or specializes the term.'}
                  </p>
                </article>
              </div>
              {biasLinksByTerm[selectedEntry.slug] ? (
                <div className="cross-links" aria-label="Related Fairground practice">
                  <p className="panel-label">Practise the idea</p>
                  {biasLinksByTerm[selectedEntry.slug]!.map((link) => (
                    <a key={link.href} className="cross-link" href={link.href}>
                      {link.label} ↗
                    </a>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <article className="translation-surface empty-state">
              <p className="panel-label">No matches</p>
              <p>
                Nothing matched that search yet. Try a broader term like <code>logos</code>,{' '}
                <code>religio</code>, <code>participatory</code>, or <code>meaning crisis</code>.
              </p>
            </article>
          )}
        </section>
      </section>

      {tab === 'translate' ? (
        <SubmitSuggestionForm
          selectedEntry={selectedEntry}
          selectedTargetLanguage={selectedTargetLanguage}
        />
      ) : null}

      {isModerator ? (
        <div className="mod-footer">
          <button type="button" className="mod-link" onClick={() => setTab(tab === 'moderator' ? 'translate' : 'moderator')}>
            {tab === 'moderator' ? '← back' : 'moderator'}
          </button>
        </div>
      ) : null}
    </main>
  )
}
