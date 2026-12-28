// Fairground adapter plugin for Vervaeke Translate (~/projects/vervaeke-translate). The React app
// is mounted into the ride container; its CSS is scoped under .fg-vt.
import { createRoot } from 'react-dom/client';
import type { FairgroundPlugin, PluginSnapshot } from '@fairground/runtime';
import { App } from './app/App';
import { createApi, PlatformProvider, VtStore } from './app/platform';
import { progressOf, stateFrom } from './app/state';
import { manifest } from './manifest';
import css from './styles.css?inline';

export { manifest };

export const plugin: FairgroundPlugin = {
  manifest,

  create(ctx, initialSnapshot) {
    const store = new VtStore(stateFrom(initialSnapshot), () => {
      ctx.progress.report(progressOf(store.snapshot));
      ctx.storage.requestSave();
    });
    const api = createApi(ctx);

    return {
      mount(container) {
        const root = document.createElement('div');
        root.className = 'fg-vt';
        const style = document.createElement('style');
        style.textContent = css;
        container.append(style, root);
        const reactRoot = createRoot(root);
        reactRoot.render(
          <PlatformProvider ctx={ctx} store={store} api={api}>
            <App />
          </PlatformProvider>,
        );
        ctx.progress.report(progressOf(store.snapshot));
        return () => {
          reactRoot.unmount();
          style.remove();
          root.remove();
        };
      },

      getSnapshot(): PluginSnapshot {
        return {
          schemaVersion: manifest.stateSchemaVersion,
          savedAt: new Date().toISOString(),
          state: structuredClone(store.snapshot),
          progress: progressOf(store.snapshot),
        };
      },

      restore(snapshot) {
        store.replace(stateFrom(snapshot));
        ctx.progress.report(progressOf(store.snapshot));
      },
    };
  },
};

export default plugin;
