// Ergänzt app.json um die Firebase-Konfiguration für Android-Push.
// Die Datei google-services.json liegt nicht im Git: Lokal wird mobile/google-services.json
// genutzt, im Expo-Build die geheime Datei-Variable GOOGLE_SERVICES_JSON (eas env, Umgebung „preview“).
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
