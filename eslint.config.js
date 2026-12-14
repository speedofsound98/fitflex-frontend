import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import react from 'eslint-plugin-react'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    plugins: { react },
    settings: { react: { version: 'detect' } },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', caughtErrors: 'none' }],
      // Core ESLint can't see variables used as <Component />.
      'react/jsx-uses-vars': 'error',
      // Security: target="_blank" without rel=noopener; javascript: URLs.
      'react/jsx-no-target-blank': 'error',
      'react/jsx-no-script-url': 'error',
      // Only BlogPost.jsx may use it (server-sanitized HTML), and it's marked inline.
      'react/no-danger': 'error',
      // Leaflet (and its CSS) loads only inside the running map components, which
      // are lazy-loaded so the map bundle never reaches other pages.
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'leaflet', message: 'Import leaflet only in src/components/running/**.' },
          { name: 'react-leaflet', message: 'Import react-leaflet only in src/components/running/**.' },
        ],
        patterns: [
          { group: ['leaflet/*', 'react-leaflet/*', 'leaflet-*'], message: 'Leaflet code belongs in src/components/running/**.' },
        ],
      }],
    },
  },
  {
    files: ['src/components/running/**/*.{js,jsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Vercel Functions run in Node.
    files: ['api/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Vitest config and test files run in Node + jsdom.
    files: ['vitest.config.js', 'src/test/**', 'src/**/*.test.{js,jsx}', 'api/**/*.test.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { 'react-refresh/only-export-components': 'off' },
  },
])
