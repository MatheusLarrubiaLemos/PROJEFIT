// No Jest os módulos nativos do Expo são simulados; o randomUUID precisa devolver um UUID de verdade
// (usa o Web Crypto global do Node).
jest.mock('expo-crypto', () => ({
  randomUUID: () => crypto.randomUUID(),
}));
