const { withAppBuildGradle } = require('expo/config-plugins');

// AARs can ship .so files for ABIs for which Expo modules were not compiled.
// Keep the APK's advertised ABIs in sync with the architectures chosen for native builds.
module.exports = config => withAppBuildGradle(config, c => {
  const marker = '// Rašo Weather ABI filters';
  if (!c.modResults.contents.includes(marker)) {
    c.modResults.contents += `
${marker}
def meteoArchitectures = (project.findProperty('reactNativeArchitectures') ?: 'arm64-v8a,x86_64').split(',').toList()
android {
    defaultConfig {
        ndk {
            abiFilters.clear()
            abiFilters.addAll(meteoArchitectures)
        }
    }
}
`;
  }
  return c;
});
