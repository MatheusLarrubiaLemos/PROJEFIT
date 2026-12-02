// https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/ (web) e Drizzle (migrations .sql)
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Migrations SQL do Drizzle importadas como código.
config.resolver.sourceExts.push('sql');
// expo-sqlite na web usa WebAssembly.
config.resolver.assetExts.push('wasm');
// SharedArrayBuffer (expo-sqlite na web) exige COEP/COOP.
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
