// No Jest os módulos nativos do Expo são simulados; o randomUUID precisa devolver um UUID de verdade
// (usa o Web Crypto global do Node).
jest.mock('expo-crypto', () => ({
  randomUUID: () => crypto.randomUUID(),
}));

// Gestos nativos: mock oficial do gesture-handler. O item do diário que desliza vira só o seu
// conteúdo (não há gesto no Jest); os testes usam as ações de acessibilidade, que fazem o mesmo.
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('react-native-gesture-handler/jestSetup');
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({
  __esModule: true,
  default: ({ children }: { children?: unknown }) => children,
}));
