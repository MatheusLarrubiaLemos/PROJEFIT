// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  globalIgnores([
    'dist/*',
    '.expo/*',
    'coverage/*',
    'node_modules/*',
    'expo-env.d.ts',
    'drizzle/*',
  ]),
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // PLANO §1.7: TypeScript strict, sem `any`.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // PLANO §1.5: chaves e SDK da Anthropic só no servidor. O app só pode usar o contrato.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/server/**', 'src/app/api/**', '**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@anthropic-ai/*', '@/server/*', '!@/server/contract'],
              message:
                'Código do servidor (chaves, SDK) não pode ir para o app: use @/server/contract.',
            },
          ],
        },
      ],
    },
  },
  {
    // PLANO §1.7: src/core é puro (sem React/Expo/React Native).
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-*',
                'react-native',
                'react-native-*',
                'expo',
                'expo-*',
                '@expo/*',
                '@react-native/*',
                '@react-navigation/*',
              ],
              message: 'src/core deve ser puro: sem React/Expo/React Native.',
            },
          ],
        },
      ],
    },
  },
]);
