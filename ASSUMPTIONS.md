# Assumptions (tell Hasan; change if wrong)
- Capacitor stays on v8 (same as his other apps, Node 22 CI); printer plugin pinned to @capgo/capacitor-printer 8.1.11.
- Fonts ship inside the app via @fontsource (IBM Plex Sans Arabic for UI, Amiri for reading/print) so they work offline.
- Release APK signing uses the same secret names as his other repos (ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD); without them CI builds a debug APK.
- "Pages" range for printing is chosen in the system print dialog.
