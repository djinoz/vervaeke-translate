// Ported from vervaeke-translate/src/components/SubmitSuggestionForm.tsx. The submitter is the
// signed-in Fairground user, so the email fields, approval tokens, and per-submission email-link
// confirmation are gone. Guests fill in the same form; submitting opens the shared Fairground
// sign-in, and the draft (kept in the plugin snapshot) carries into the account to be sent.
// Suggestions are credited to the account's Fairground nickname (one per person, the same in
// every ride, chosen on first use), never the email; the server looks it up itself.
import { useEffect, useState } from 'react'
import { sourceLanguageOptions } from '../lib/corpus'
import { usePlatform, useVtState, type Draft } from '../platform'
import type { SeedCorpusEntry } from '../types'

type Mode = 'translation-improvement' | 'new-term'

interface Props {
  selectedEntry: SeedCorpusEntry | null
  selectedTargetLanguage: string
}

export default function SubmitSuggestionForm({ selectedEntry, selectedTargetLanguage }: Props) {
  const { ctx, store, api } = usePlatform()
  const { draft } = useVtState()
  const signedIn = ctx.user.kind === 'signed-in'
  const [mode, setMode] = useState<Mode>(draft.newTerm || draft.newTermTranslation ? 'new-term' : 'translation-improvement')
  const [submitting, setSubmitting] = useState(false)
  const [successKind, setSuccessKind] = useState<Mode | null>(null)
  const [error, setError] = useState('')
  const set = (key: keyof Draft) => (e: { target: { value: string } }) => store.setDraft({ [key]: e.target.value })
  const [nickname, setNickname] = useState<string>()

  useEffect(() => {
    let live = true
    void ctx.account.nickname().then((n) => live && setNickname(n))
    return () => {
      live = false
    }
  }, [ctx])

  // Signed in: make sure there is a nickname to credit, asking for one the first time.
  async function ensureNickname(): Promise<boolean> {
    const n = await ctx.account.requestNickname('Suggestions are shown under your nickname, never your email.')
    if (n) setNickname(n)
    return !!n
  }

  // Guests: keep the draft and ask for the one shared sign-in instead of sending.
  function needsSignIn(): boolean {
    if (signedIn) return false
    ctx.account.requestSignIn('Sign in to send your suggestion to the moderators. Your draft is kept.')
    return true
  }

  async function handleTranslationSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedEntry || needsSignIn() || !(await ensureNickname())) return
    setSubmitting(true)
    setError('')
    try {
      await api.submitTranslation({
        termSlug: selectedEntry.slug,
        proposedTargetLanguage: selectedTargetLanguage,
        proposedTranslation: draft.translation,
        proposedOriginBackground: draft.origin,
        proposedVervaekeUsage: draft.usage,
      })
      setSuccessKind('translation-improvement')
      store.setDraft({ translation: '', origin: '', usage: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleNewTermSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (needsSignIn() || !(await ensureNickname())) return
    setSubmitting(true)
    setError('')
    try {
      await api.submitNewTerm({
        proposedSourceTerm: draft.newTerm,
        sourceLanguage: draft.newTermLanguage,
        proposedTranslation: draft.newTermTranslation,
        proposedOriginBackground: draft.newTermOrigin,
        proposedVervaekeUsage: draft.newTermUsage,
      })
      setSuccessKind('new-term')
      store.setDraft({ newTerm: '', newTermLanguage: '', newTermTranslation: '', newTermOrigin: '', newTermUsage: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  function handleModeChange(next: Mode) {
    setMode(next)
    setSuccessKind(null)
    setError('')
  }

  const nicknameField = signedIn ? (
    <p className="submit-context-label">
      {nickname
        ? <>Shown in Activity as <strong>{nickname}</strong>. Change it from your account menu.</>
        : 'You’ll choose a nickname when you send this; it’s shown in Activity, never your email.'}
    </p>
  ) : null

  const guestNote = signedIn ? null : (
    <p className="submit-context-label">
      Anyone can draft a suggestion. Sending it asks you to sign in once (the same Fairground sign-in
      works for every ride) and keeps your draft.
    </p>
  )

  return (
    <section className="submit-card">
      <div className="submit-card-head">
        <div>
          <h2 className="submit-heading">Contribute a translation</h2>
          <p className="submit-subheading">
            Suggest a clearer translation for an existing term, or propose a new term for the glossary.
          </p>
        </div>
      </div>

      <div className="submit-tabs">
        <button
          type="button"
          className={mode === 'translation-improvement' ? 'submit-tab active' : 'submit-tab'}
          onClick={() => handleModeChange('translation-improvement')}
        >
          Suggest better translation
        </button>
        <button
          type="button"
          className={mode === 'new-term' ? 'submit-tab active' : 'submit-tab'}
          onClick={() => handleModeChange('new-term')}
        >
          Propose new term
        </button>
      </div>

      {successKind ? (
        <div className="submit-success-area">
          <div className="submit-success-banner">
            {successKind === 'new-term'
              ? 'Thanks — your term proposal is now awaiting moderator review.'
              : 'Thanks — your translation has been added to the review queue as a contender.'}
          </div>
          <button type="button" className="submit-secondary-btn" onClick={() => setSuccessKind(null)}>
            Submit another
          </button>
        </div>
      ) : mode === 'translation-improvement' ? (
        <form className="submit-form" onSubmit={handleTranslationSubmit}>
          {selectedEntry ? (
            <p className="submit-context-label">
              Improving translation of <strong>{selectedEntry.term}</strong>{' '}
              → <em>{selectedTargetLanguage.replace(/-/g, ' ')}</em>
            </p>
          ) : (
            <p className="submit-context-label submit-no-term">Select a term above to suggest an improvement.</p>
          )}

          <label className="submit-field">
            <span>Your improved translation <span className="submit-required">*</span></span>
            <textarea
              value={draft.translation}
              onChange={set('translation')}
              required
              rows={3}
              maxLength={1000}
              placeholder="A clearer way to put it…"
              disabled={!selectedEntry || submitting}
            />
          </label>

          <div className="submit-optional-grid">
            <label className="submit-field">
              <span>Origin / background <span className="submit-optional">(optional)</span></span>
              <textarea
                value={draft.origin}
                onChange={set('origin')}
                rows={2}
                maxLength={2000}
                placeholder="Where the term comes from…"
                disabled={!selectedEntry || submitting}
              />
            </label>
            <label className="submit-field">
              <span>Vervaeke usage <span className="submit-optional">(optional)</span></span>
              <textarea
                value={draft.usage}
                onChange={set('usage')}
                rows={2}
                maxLength={2000}
                placeholder="How Vervaeke specializes this term…"
                disabled={!selectedEntry || submitting}
              />
            </label>
          </div>

          <div className="submit-optional-grid">{nicknameField}</div>

          {guestNote}

          <div className="submit-bottom-row">
            <button type="submit" className="submit-btn" disabled={!selectedEntry || submitting}>
              {submitting ? 'Submitting…' : 'Submit suggestion'}
            </button>
          </div>

          {error && <p className="submit-error">{error}</p>}
        </form>
      ) : (
        <form className="submit-form" onSubmit={handleNewTermSubmit}>
          <p className="submit-context-label">Propose a Vervaeke term that isn't in the glossary yet.</p>

          <div className="submit-optional-grid">
            <div className="submit-field-grid compact-two-up">
              <label className="submit-field">
                <span>Proposed source term <span className="submit-required">*</span></span>
                <input
                  value={draft.newTerm}
                  onChange={set('newTerm')}
                  required
                  maxLength={120}
                  placeholder="What is the term?"
                  disabled={submitting}
                />
              </label>

              <label className="submit-field">
                <span>Source language <span className="submit-required">*</span></span>
                <select
                  value={draft.newTermLanguage}
                  onChange={set('newTermLanguage')}
                  required
                  disabled={submitting}
                >
                  <option value="">Choose source language…</option>
                  {sourceLanguageOptions.map((language) => (
                    <option key={language} value={language}>
                      {language.charAt(0).toUpperCase() + language.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <label className="submit-field">
            <span>Plain English translation <span className="submit-required">*</span></span>
            <textarea
              value={draft.newTermTranslation}
              onChange={set('newTermTranslation')}
              required
              rows={3}
              maxLength={1000}
              placeholder="What it means in plain English…"
              disabled={submitting}
            />
          </label>

          <div className="submit-optional-grid">
            <label className="submit-field">
              <span>Origin / background <span className="submit-optional">(optional)</span></span>
              <textarea
                value={draft.newTermOrigin}
                onChange={set('newTermOrigin')}
                rows={2}
                maxLength={2000}
                placeholder="Where the term comes from…"
                disabled={submitting}
              />
            </label>
            <label className="submit-field">
              <span>Vervaeke usage <span className="submit-optional">(optional)</span></span>
              <textarea
                value={draft.newTermUsage}
                onChange={set('newTermUsage')}
                rows={2}
                maxLength={2000}
                placeholder="How Vervaeke specializes this term…"
                disabled={submitting}
              />
            </label>
          </div>

          <div className="submit-optional-grid">{nicknameField}</div>

          {guestNote}

          <div className="submit-bottom-row">
            <button type="submit" className="submit-btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Propose term'}
            </button>
          </div>

          {error && <p className="submit-error">{error}</p>}
        </form>
      )}
    </section>
  )
}
