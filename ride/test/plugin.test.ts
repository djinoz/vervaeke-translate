import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MemorySnapshotStore,
  PluginRegistry,
  launchExperience,
  startLeakProbe,
  type ExperienceSession,
  type LaunchOptions,
} from '@fairground/runtime';
import translate from '../src/index';

// React renders asynchronously; act() waits until everything scheduled (renders, effects, the
// promise callbacks they start) has committed before the test asserts.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const settle = () => new Promise<void>((r) => setTimeout(r, 0));
// Runs a step and lets everything it triggers settle within the same act() scope.
const step = <T,>(fn: () => T | Promise<T>) =>
  act(async () => {
    const result = await fn();
    await settle();
    return result;
  });

const noFunctions = async (_pluginId: string, name: string) => {
  if (name === 'moderatorCheck') return { moderator: false };
  if (name === 'listSuggestions') return { suggestions: [], page: 1, pageSize: 12, total: 0, totalPages: 1 };
  throw new Error(`unexpected call ${name}`);
};

function setup(store = new MemorySnapshotStore()) {
  const registry = new PluginRegistry();
  registry.register({ manifest: translate.manifest, load: async () => translate });
  const container = document.createElement('div');
  document.body.append(container);
  const launch = async (extra: Partial<LaunchOptions> = {}) => {
    return step(() => launchExperience({
      registry,
      store,
      pluginId: 'vervaeke-translate',
      container,
      user: { kind: 'signed-in', uid: 'u1' },
      onExitRequested: () => {},
      callFunction: noFunctions,
      ...extra,
    }));
  };
  return { store, container, launch };
}

const translation = (c: HTMLElement) => c.querySelector('.translation-copy')?.textContent ?? '';
const searchValue = (c: HTMLElement) => c.querySelector<HTMLInputElement>('input[type="search"]')!.value;

// Sets a React-controlled field the way a user's typing does.
const type = (el: HTMLTextAreaElement | HTMLInputElement, value: string) =>
  step(() => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

const exit = (s: ExperienceSession | undefined) => step(async () => void (await s?.exit()));

async function fillTranslationDraft(c: HTMLElement) {
  await type(c.querySelector<HTMLTextAreaElement>('.submit-form textarea')!, 'A clearer phrasing.');
}

const submit = async (c: HTMLElement) => {
  await step(() => c.querySelector<HTMLButtonElement>('.submit-form .submit-btn')!.click());
};

describe('vervaeke-translate plugin', () => {
  let session: ExperienceSession | undefined;
  afterEach(async () => {
    await exit(session);
    session = undefined;
    document.body.replaceChildren();
  });

  it('opens on "meaning crisis" with nothing explored yet', async () => {
    const { launch, container } = setup();
    session = await launch();
    expect(searchValue(container)).toMatch(/meaning crisis/i);
    expect(translation(container).length).toBeGreaterThan(10);
    expect(session.status().progress.status).toBe('not-started');
  });

  it('a deep link opens the term and counts it as explored', async () => {
    const { launch, container } = setup();
    session = await launch({ subRoute: '/term/religio' });
    expect(searchValue(container)).toMatch(/religio/i);
    expect(session.status().progress.label).toMatch(/^1 of \d+ terms explored$/);
  });

  it('links relevance terms to the matching Bias Garden practice', async () => {
    const { launch, container } = setup();
    session = await launch({ subRoute: '/term/relevance-realization' });
    const link = container.querySelector<HTMLAnchorElement>('.cross-link');
    expect(link?.textContent).toContain('Availability bias');
    expect(link?.getAttribute('href')).toBe('/x/bias-garden/flower/availability');
  });

  it('restores the selected term, target language, and explored terms in a new session', async () => {
    const store = new MemorySnapshotStore();
    const first = setup(store);
    session = await first.launch({ subRoute: '/term/religio' });
    const select = first.container.querySelector<HTMLSelectElement>('.toolbar-target select')!;
    await step(() => {
      select.value = 'fr';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await exit(session);
    document.body.replaceChildren();

    const second = setup(store);
    session = await second.launch();
    expect(searchValue(second.container)).toMatch(/religio/i);
    expect(second.container.querySelector<HTMLSelectElement>('.toolbar-target select')!.value).toBe('fr');
    expect(session.status().progress.completedUnits).toBe(1);
  });

  it('ignores saved terms that are no longer in the corpus', async () => {
    const store = new MemorySnapshotStore();
    await store.save(
      'vervaeke-translate',
      '1.0.0',
      {
        schemaVersion: 1,
        savedAt: '',
        state: { selectedSlug: 'gone', targetLanguage: 'plain-english', explored: ['gone', 'religio'] },
        progress: { status: 'in-progress', label: '' },
      },
      0,
    );
    const { launch, container } = setup(store);
    session = await launch();
    expect(searchValue(container)).toMatch(/meaning crisis/i);
    expect(session.status().progress.completedUnits).toBe(1);
  });

  it('a guest submitting opens the shared sign-in and keeps the draft for the account', async () => {
    const onSignInRequested = vi.fn();
    const callFunction = vi.fn(noFunctions);
    const { launch, container } = setup();
    session = await launch({ user: { kind: 'guest' }, canPersist: false, onSignInRequested, callFunction });
    await fillTranslationDraft(container);
    await submit(container);

    expect(onSignInRequested).toHaveBeenCalledOnce();
    expect(callFunction.mock.calls.map((c) => c[1])).not.toContain('submitTranslation');
    const snapshot = session.snapshot();
    expect((snapshot.state as { draft: { translation: string } }).draft.translation).toBe('A clearer phrasing.');
    // A draft alone counts as started, so the shell carries it into the account at sign-in.
    expect(snapshot.progress.status).toBe('in-progress');
  });

  it('a signed-in user submits the draft under their Fairground nickname, then the draft clears', async () => {
    const callFunction = vi.fn(async (pluginId: string, name: string) =>
      name === 'submitTranslation' ? { suggestion: { id: 'abc' } } : noFunctions(pluginId, name),
    );
    const onNicknameRequested = vi.fn(async () => 'Other');
    const { launch, container } = setup();
    session = await launch({ callFunction, getNickname: async () => 'Tester', onNicknameRequested });
    await fillTranslationDraft(container);
    expect(container.querySelector('.submit-form')!.textContent).toContain('Shown in Activity as Tester');
    await submit(container);

    expect(onNicknameRequested).not.toHaveBeenCalled();
    // The server credits the account's nickname; the request carries none.
    expect(callFunction).toHaveBeenCalledWith('vervaeke-translate', 'submitTranslation', {
      termSlug: 'meaning-crisis',
      proposedTargetLanguage: 'plain-english',
      proposedTranslation: 'A clearer phrasing.',
      proposedOriginBackground: '',
      proposedVervaekeUsage: '',
    });
    expect(container.querySelector('.submit-success-banner')?.textContent).toMatch(/review queue/);
    expect((session.snapshot().state as { draft: { translation: string } }).draft.translation).toBe('');
  });

  it('without a nickname, sending first asks for one; declining keeps the draft unsent', async () => {
    const callFunction = vi.fn(async (pluginId: string, name: string) =>
      name === 'submitTranslation' ? { suggestion: { id: 'abc' } } : noFunctions(pluginId, name),
    );
    let answer: string | undefined;
    const onNicknameRequested = vi.fn(async () => answer);
    const { launch, container } = setup();
    session = await launch({ callFunction, getNickname: async () => undefined, onNicknameRequested });
    await fillTranslationDraft(container);
    expect(container.querySelector('.submit-form')!.textContent).toContain('You’ll choose a nickname when you send this');

    await submit(container);
    expect(onNicknameRequested).toHaveBeenCalledWith('Suggestions are shown under your nickname, never your email.');
    expect(callFunction.mock.calls.map((c) => c[1])).not.toContain('submitTranslation');
    expect((session.snapshot().state as { draft: { translation: string } }).draft.translation).toBe('A clearer phrasing.');

    answer = 'QuietOtter42';
    await submit(container);
    expect(callFunction.mock.calls.map((c) => c[1])).toContain('submitTranslation');
    expect(container.querySelector('.submit-success-banner')?.textContent).toMatch(/review queue/);
  });

  it('offers the moderator tab only to moderators', async () => {
    const plain = setup();
    session = await plain.launch();
    expect(plain.container.querySelector('.mod-link')).toBeNull();
    await exit(session);
    document.body.replaceChildren();

    const mod = setup();
    session = await mod.launch({
      callFunction: async (pluginId, name) => (name === 'moderatorCheck' ? { moderator: true } : noFunctions(pluginId, name)),
    });
    expect(mod.container.querySelector('.mod-link')?.textContent).toBe('moderator');
  });

  it('cleans up listeners, timers, and styles on exit', async () => {
    const probe = startLeakProbe();
    try {
      const { launch } = setup();
      const s = await launch();
      await exit(s);
      expect(probe.report()).toEqual({ listeners: [], intervals: 0, globalStyles: 0 });
      expect(document.querySelector('.fg-vt')).toBeNull();
    } finally {
      probe.dispose();
    }
  });
});
