import type { PluginManifest } from '@fairground/runtime';

export const manifest: PluginManifest = {
  id: 'vervaeke-translate',
  version: '1.0.0',
  apiVersion: '1',
  title: 'Vervaeke Translate',
  shortDescription: 'Translate Vervaeke into words a normal human can parse, and suggest better ones.',
  category: 'focus',
  icon: '🗣️',
  accent: '#7c4dff',
  maturity: 'pilot',
  entry: 'adapter',
  capabilities: {
    persistence: 'cloud',
    authentication: 'optional',
    sharing: 'none',
    leaderboard: 'none',
    // Community suggestions and moderation go through the plugin's own Functions.
    network: 'trusted-write',
    notifications: false,
    export: false,
  },
  progress: {
    schemaVersion: 1,
    unit: 'topics',
    completionModel: 'percentage',
    streakEnabledByDefault: false,
    supportsResume: true,
    supportsReset: true,
  },
  stateSchemaVersion: 1,
  privacy: { sensitivity: 'low', cloudSyncDefault: 'on' },
  routes: ['/term/:slug', '/activity', '/moderate'],
};
