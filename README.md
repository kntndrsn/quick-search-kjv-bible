# Bible Quick Search KJV

An offline King James Version Bible reader for Android phones, foldables, and tablets.

## Features

- Search by reference, book name, or verse text, with matching words highlighted.
- Browse books and chapters, or swipe between chapters.
- Tap the history icon next to the bottom search box to reopen a recently visited chapter. Revisiting a chapter moves it to the top without adding a duplicate.
- Adjust text size with pinch-to-zoom or shared reader and search controls.
- Resume reading where you left off, with saved text size and light/dark themes.

History is saved locally. Set `MAX_RECENT_CHAPTERS` in `ChapterHistory.kt` to change how many chapters are kept and shown (default 5). Tap **Clear** in Recent chapters to erase the list without losing your reading position. It stays empty until you open a chapter again.

## Privacy and backups

Reading position, the selected verse, text size, theme, and recent chapter visits (including visit times) are saved in the app-private `reader_preferences` DataStore. Search query text is kept in memory, not saved. The bundled read-only Bible database is stored in Android's `noBackupFilesDir`.

Android backup is disabled in `AndroidManifest.xml` with `android:allowBackup="false"`. Both `backup_rules.xml` (Android 11 and earlier) and `data_extraction_rules.xml` (Android 12+) exclude all nine supported app-storage domains, including DataStore files, databases, preferences, app-specific external files, and device-protected storage. The Android 12+ exclusions cover both cloud backup and device-to-device transfer; the transfer exclusions are necessary because some manufacturers do not disable transfers with `allowBackup` alone.

Reading position, settings, and history are intentionally not restored after reinstalling or moving to another device. These rules apply to builds containing this configuration; they do not delete backups created by older versions. The release app has no `INTERNET` permission or analytics, advertising, or crash-reporting SDKs. These app controls do not govern independent services such as the user's keyboard or operating-system diagnostics.

## Build

Open the project in Android Studio, or use the Gradle wrapper:

```powershell
.\gradlew.bat assembleDebug
.\gradlew.bat test
```

## Bible data

The app bundles its Bible database for offline use. To rebuild it from the checked-in OSIS XML source (`tools/sources/kjvlite.xml`) and verify it against that source:

```powershell
python .\tools\import_osis_to_sqlite.py
```
