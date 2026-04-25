import tsParser from '@typescript-eslint/parser';

export default [
  {
    ignores: ['dist/**', 'src/generated/**', 'node_modules/**'],
  },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
        sourceType: 'module',
      },
    },
  },
];
