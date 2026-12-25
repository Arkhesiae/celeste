

import { readFileSync } from 'node:fs';
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import eslintPluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import typescriptEslint from 'typescript-eslint';

const autoImportGlobals = JSON.parse(readFileSync(new URL('./.eslintrc-auto-import.json', import.meta.url), 'utf8')).globals;

export default typescriptEslint.config(
  { ignores: ['*.d.ts', '**/coverage', '**/dist'] },
  {
    extends: [
      eslint.configs.recommended,
      ...typescriptEslint.configs.recommended,
      ...eslintPluginVue.configs['flat/recommended'],
    ],
    files: ['**/*.{ts,vue}', 'src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        // Auto-imports (Vue, vue-router, Pinia...) listed by unplugin-auto-import
        ...autoImportGlobals,
        ref: 'readonly',
        computed: 'readonly',
        watch: 'readonly',
        watchEffect: 'readonly',
        // Compiled away by vue-router's file-based routing
        definePage: 'readonly',
      },
      parserOptions: {
        parser: typescriptEslint.parser,
      },
    },
    rules: {
      // A name neither imported nor declared fails only at run time: the build says nothing
      'no-undef': 'error',
    },
  },
  
  {
    files: ['**/*.vue'],
    rules: {
      // Composition API with <script setup> only (project rule)
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/block-order': ['warn', { order: ['template', 'script', 'style'] }],
      // Plain JavaScript, no `lang="ts"` (project rule)
      'vue/block-lang': ['error', { script: { allowNoLang: true } }],
      // An event is emitted in kebab-case, as it is listened to (`update:modelValue` is Vue's own)
      'vue/custom-event-name-casing': ['error', 'kebab-case', { ignores: ['/^update:/'] }],
      // Same for a name used in a template
      'vue/no-undef-properties': 'error',
      // Layout of attributes belongs to Prettier
      'vue/first-attribute-linebreak': 'off',
      // Vuetify data tables name their slots `#item.<key>`
      'vue/valid-v-slot': ['error', { allowModifiers: true }],
    },
  },
  {
    // Single-word names kept on purpose: the file name is the auto-import name used across the app
    files: [
      'src/components/Assets/Logo.vue',
      'src/components/Financement/Donations.vue',
      'src/components/Rotations/Timeline/Timeline.vue',
      'src/components/common/Loaders/Loading.vue',
    ],
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    // Pages and layouts are named by their file (`login`, `admin`...), the router and the layouts plugin read the name
    files: ['src/pages/**/*.vue', 'src/layouts/**/*.vue'],
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  eslintConfigPrettier
);