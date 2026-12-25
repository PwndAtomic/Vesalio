// electron-builder configuration. Every name comes from app.config.json (single source of truth).
// The app is the shell in desktop/ plus the complete website build (www-web/, made by scripts/web-prepare.mjs) in resources/web.
const cfg = require('./app.config.json');

module.exports = {
  appId: cfg.appId,
  productName: cfg.fullName,
  copyright: 'Vesalio - education only, not for diagnosis',
  directories: { output: 'release', buildResources: 'build' },
  files: ['desktop/**/*', 'build/icon.ico', 'package.json', 'app.config.json'],
  extraResources: [
    { from: 'www-web', to: 'web' },
  ],
  electronLanguages: ['en-US', 'nl'], // only the two languages of the app: the other Chromium language files are left out (smaller app)
  publish: null, // no automatic updating: the app tells you when a newer version exists
  asar: true,
  compression: 'normal',
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }, { target: 'portable', arch: ['x64'] }],
    icon: 'build/icon.ico',
    executableName: cfg.fileSafeName,
    artifactName: cfg.fileSafeName + '-${version}.${ext}',
    signAndEditExecutable: true,
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    deleteAppDataOnUninstall: false,
    createStartMenuShortcut: true,
    createDesktopShortcut: false,
    shortcutName: cfg.fullName,
    uninstallDisplayName: cfg.fullName,
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
    installerHeaderIcon: 'build/icon.ico',
    include: 'build/installer.nsh',
    license: 'build/license.txt',
    artifactName: cfg.fileSafeName + '-Setup-${version}.${ext}',
  },
  portable: {
    artifactName: cfg.fileSafeName + '-Portable-${version}.${ext}',
  },
};
