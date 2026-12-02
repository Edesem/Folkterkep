import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Browser globals that the pure modules in src/lib must not touch (see CLAUDE.md, Architecture). */
const BROWSER_ONLY = [
  'document',
  'window',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'matchMedia',
  'getComputedStyle',
  'innerWidth',
  'innerHeight',
  'requestAnimationFrame',
  'fetch',
].map((name) => ({ name, message: 'src/lib holds pure logic: pass this in from src/main.ts instead.' }));

/** Globals that Node has but the browser does not. */
const NODE_ONLY = ['process', 'Buffer', '__dirname', '__filename', 'require', 'module', 'global'].map((name) => ({
  name,
  message: 'Browser code cannot use Node globals.',
}));

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'data/raw'] },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      eqeqeq: ['error', 'always'],
      curly: ['error', 'multi-line'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-param-reassign': 'error',
      'prefer-template': 'error',
      'object-shorthand': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // `||` on strings is deliberate: an empty name counts as missing.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: { string: true } }],
      '@typescript-eslint/prefer-optional-chain': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true },
      ],
    },
  },

  // The browser app.
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-restricted-globals': ['error', ...NODE_ONLY],
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['node:*'], message: 'Browser code cannot import Node modules.' }] },
      ],
    },
  },
  // A ratchet on the untested app shell (CLAUDE.md, rule 1): lower `max` as logic moves out of
  // src/main.ts into tested modules, and never raise it.
  {
    files: ['src/main.ts'],
    rules: { 'max-lines': ['error', { max: 393, skipBlankLines: true, skipComments: true }] },
  },
  // Pure logic: no DOM, no network, no map instance. Type-only imports from maplibre-gl are fine.
  {
    files: ['src/lib/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...NODE_ONLY, ...BROWSER_ONLY],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'maplibre-gl',
              allowTypeImports: true,
              message: 'src/lib must not drive the map: import types only.',
            },
          ],
          patterns: [{ group: ['node:*'], message: 'Browser code cannot import Node modules.' }],
        },
      ],
    },
  },

  // The data pipeline: Node only, and it may log its progress.
  {
    files: ['scripts/**/*.ts', 'vite.config.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // Tests: Node plus a DOM (happy-dom); never focus or skip a test to get green.
  {
    files: ['tests/**/*.ts'],
    ...vitest.configs.recommended,
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      ...vitest.configs.recommended.rules,
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/no-identical-title': 'error',
      // expect(value, message) is Vitest API.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      // Tests read fixtures and generated data with non-null assertions and loose JSON on purpose.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },

  // Plain JS config files are not part of a TypeScript project.
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },

  // Formatting is Prettier's job: turn off every rule that would fight it.
  prettier,
);
