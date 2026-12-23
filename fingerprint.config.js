// package.json scripts don't affect the native app; keep them out of the OTA runtime fingerprint.
const { SourceSkips } = require('expo/fingerprint');

/** @type {import('expo/fingerprint').Config} */
module.exports = { sourceSkips: SourceSkips.PackageJsonScriptsAll };
