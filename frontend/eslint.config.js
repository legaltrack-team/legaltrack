import storybook from 'eslint-plugin-storybook'

import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import vueTsEslintConfig from '@vue/eslint-config-typescript'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import boundaries from 'eslint-plugin-boundaries'

export default [
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },
  {
    name: 'app/files-to-ignore',
    ignores: [
      '**/dist/**',
      '**/dist-ssr/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/storybook-static/**',
    ],
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  ...vueTsEslintConfig(),
  skipFormatting,
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      // В 5.4 mode folder сам добавляет /**/*. Паттерн — корень слоя или слайса.
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'pages', pattern: 'src/pages/*', capture: ['slice'] },
        { type: 'widgets', pattern: 'src/widgets/*', capture: ['slice'] },
        { type: 'features', pattern: 'src/features/*', capture: ['slice'] },
        { type: 'entities', pattern: 'src/entities/*', capture: ['slice'] },
        { type: 'shared', pattern: 'src/shared' },
      ],
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.app.json',
        },
        node: {
          extensions: ['.js', '.ts', '.vue', '.json'],
        },
      },
    },
    rules: {
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            // app — один слой без слайсов, файлы внутри него импортируют друг друга.
            { from: 'app', allow: ['app', 'pages', 'widgets', 'features', 'entities', 'shared'] },
            {
              from: 'pages',
              allow: [
                ['pages', { slice: '${from.slice}' }],
                'widgets',
                'features',
                'entities',
                'shared',
              ],
            },
            {
              from: 'widgets',
              allow: [['widgets', { slice: '${from.slice}' }], 'features', 'entities', 'shared'],
            },
            {
              from: 'features',
              allow: [['features', { slice: '${from.slice}' }], 'entities', 'shared'],
            },
            {
              from: 'entities',
              allow: [['entities', { slice: '${from.slice}' }], 'entities', 'shared'],
            },
            { from: 'shared', allow: ['shared'] },
          ],
        },
      ],
      'boundaries/entry-point': [
        'error',
        {
          default: 'disallow',
          rules: [
            { target: ['pages', 'widgets', 'features'], allow: 'index.ts' },
            { target: ['entities'], allow: ['index.ts', '@x/*.ts'] },
            { target: ['shared', 'app'], allow: '**' },
          ],
        },
      ],
    },
  },
  ...storybook.configs['flat/recommended'],
]
