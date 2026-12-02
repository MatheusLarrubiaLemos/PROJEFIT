// https://docs.expo.dev/develop/unit-testing/
/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/.expo/', '/dist/'],
  setupFiles: ['<rootDir>/jest.setup.ts'],
  // Fluxos inteiros pela interface (várias telas) passam de 5 s no runner do CI (2 núcleos).
  testTimeout: 30_000,
  // Cobertura da lógica pura (PLANO Fase 1: ≥ 95% em src/core).
  collectCoverageFrom: ['src/core/**/*.ts', '!src/core/**/__tests__/**', '!src/core/types.ts'],
  coverageReporters: ['text', 'text-summary'],
  coverageThreshold: {
    './src/core/': { statements: 95, branches: 95, functions: 95, lines: 95 },
  },
};
