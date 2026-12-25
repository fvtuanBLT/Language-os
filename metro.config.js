// Web build (iPhone/iPad home-screen app) only; Android resolves exactly as before.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// db.ts still imports expo-sqlite (native + server render); its unused web worker references a .wasm asset.
config.resolver.assetExts.push('wasm');

// react-native-audio-api's web build has no recorder / queue source: use our Web Audio stand-in.
const webAudio = path.resolve(__dirname, 'src/lib/web-audio.ts');
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) =>
  platform === 'web' && name === 'react-native-audio-api'
    ? { type: 'sourceFile', filePath: webAudio }
    : (resolve ?? ctx.resolveRequest)(ctx, name, platform);

module.exports = config;
