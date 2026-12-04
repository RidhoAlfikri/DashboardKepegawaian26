import { defineConfig } from 'vitest/config';

const NODE_SQLITE_ID = '\0node-sqlite-native';

export default defineConfig({
  plugins: [
    {
      // Vitest 2.1's vite-node does not recognise `node:sqlite` as a builtin
      // (Node 26 lists it only as `node:sqlite` in builtinModules), so load it
      // through Node's own require instead of Vite's module runner.
      name: 'vitest-node-sqlite',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'node:sqlite') return NODE_SQLITE_ID;
      },
      load(id) {
        if (id !== NODE_SQLITE_ID) return;
        return [
          "import { createRequire } from 'node:module';",
          "const require = createRequire(import.meta.url);",
          "const mod = require('node:sqlite');",
          'export const DatabaseSync = mod.DatabaseSync;',
          'export const StatementSync = mod.StatementSync;',
          'export const constants = mod.constants;',
          'export default mod;',
        ].join('\n');
      },
    },
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
