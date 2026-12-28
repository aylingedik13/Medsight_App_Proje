module.exports = {
  preset: 'jest-expo',
  setupFiles: ['./jest.setup.js'],
  testMatch: ['**/src/**/*.test.ts', '**/src/**/*.test.tsx'],
  testTimeout: 20000,
  cache: false,
  moduleNameMapper: {
    '\\.glb$': '<rootDir>/src/__tests__/glb-mock.js',
  },
};
