// Two apps side by side on the phone:
// - default (stable, used daily): code bundled inside, gets OTA updates via publish.cmd
// - APP_VARIANT=development (dev client): loads code from the laptop's dev server
//
// Your EAS account lives in eas.local.json (git-ignored, see SETUP.md): { "owner": "...", "projectId": "..." }.
// Without it the app still builds and runs locally, just without EAS Build / OTA updates.
let eas = {};
try {
  eas = require('./eas.local.json');
} catch {}

module.exports = ({ config }) => {
  const dev = process.env.APP_VARIANT === 'development';
  return {
    ...config,
    name: dev ? 'Language OS Dev' : 'Language OS',
    android: { ...config.android, package: dev ? 'com.languageos.app' : 'com.languageos.learn' },
    ...(eas.projectId && {
      owner: eas.owner,
      extra: { ...config.extra, eas: { projectId: eas.projectId } },
      updates: { url: `https://u.expo.dev/${eas.projectId}` },
    }),
  };
};
