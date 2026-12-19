import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

// AGENTS.md 5章のフォルダ。features/ どうしは直接importしない
const features = ['team', 'plans', 'capture', 'browse', 'report'];

const noCrossFeatureImports = (name) => {
  const others = features.filter((other) => other !== name).join('|');
  const message = 'features/ どうしで直接importしない。共有するものは shared/ に置く（AGENTS.md 5章）';
  return {
    files: [`src/features/${name}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            // 例: ../capture、../../capture/x
            { regex: `^(\\.\\./)+(${others})(/|$)`, message },
            // 例: ../../features/capture、src/features/capture/x
            { regex: `(^|/)features/(${others})(/|$)`, message },
          ],
        },
      ],
    },
  };
};

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'prototype'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
    },
  },
  ...features.map(noCrossFeatureImports),
);
