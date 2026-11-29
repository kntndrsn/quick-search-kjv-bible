# Bible Quick Search KJV

An offline King James Version Bible reader for Android phones, foldables, and tablets.

## Features

- Search by reference, book name, or verse text, with matching words highlighted.
- Browse books and chapters, or swipe between chapters.
- Adjust text size with pinch-to-zoom or shared reader and search controls.
- Resume reading where you left off, with saved text size and light/dark themes.

Android and the web reader follow the device's light or dark setting by default,
including at startup. The theme button saves an explicit reader preference without
changing the device setting. An installed web app's splash is drawn by the browser;
some browsers keep the system color from installation until they refresh the app.

On Android and the web, tap the history icon next to Search to open **Recent chapters**. It lists the last 10 distinct chapters, newest first, with the time since each visit. Select a chapter to reopen it, or tap **Clear** to erase the list without losing your reading position. It stays empty until you open a chapter again. The limit is set by `MAX_RECENT_CHAPTERS` in Android's `ChapterHistory.kt` and the web reader's `chapter-history.js`.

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

## Web reader

The `web/` reader is a static website that can be hosted on GitHub Pages.
It uses compressed chapter data generated from the same Bible source as Android.
Reading content loads first; text and heading search load separately when needed.
No backend is required. Recent chapter visits and their timestamps are saved in
this site's local browser storage, separately from offline downloads. Clearing
the list does not remove downloaded chapters.

Use Node.js 22+ and Python 3.12+ (standard library only):

```powershell
Set-Location web
npm.cmd ci
npm.cmd test
npm.cmd run dev
```

On systems without PowerShell's script restriction, `npm` works in place of
`npm.cmd`. Python must be available as `python`; set `PYTHON` to another Python
executable if needed.

For a production build:

```powershell
Set-Location web
$env:WEB_BASE = "/quick-search-kjv-bible/bible/"
npm.cmd run build
```

Publish the **contents** of `web/dist/` at that base path. Leave `WEB_BASE` unset
for a site served at `/`. Development and preview servers are only local tools,
not hosting requirements.

The build generates gzip-compressed chapters and search data, with plain JSON
compatibility for browsers without native gzip decoding. Generated files stay
out of source control, and hosting requires no custom compression headers.
Servers must send `.gz` files as-is, without `Content-Encoding: gzip`, because
the reader verifies their exact bytes. GitHub Pages does this, and the dev and
preview servers are configured to match.

To test the offline app locally, run `npm.cmd run build` with `WEB_BASE` unset,
then `npm.cmd run preview` and open http://localhost:4173/.

### Offline use

Visited chapters and loaded search data are cached automatically. Selecting an
uncached chapter fetches it when online. Open the table of contents and select
**Download entire Bible** for complete offline reading and search, with download
progress, cancellation, and retry. Interrupted downloads reuse cached files.

Offline installation requires the production site over HTTPS or localhost.
After updating, download again to include the new version. Older
offline versions are retained, so updates can use additional storage.
**Verify offline download** checks downloaded files and restores missing ones
when online. Browser storage can be cleared; clearing this site's data also
removes saved preferences and downloads.

### Updates

The reader keeps running its installed version until you accept a new one, so
reloading alone does not update it. It checks for a newly published version
when opened and when returning to the foreground (at most once a minute). To
check right away, open the table of contents and select **Check for updates**.
Once the new version is downloaded and verified, a bar
above Search offers **Update**, which reloads every open reader tab on the new
version. Each tab reopens at its own reading position; a newly opened tab starts
where you last read. **Later** hides the bar until the
reader is next opened or another version is found.

### GitHub Pages

In repository **Settings > Pages**, select **GitHub Actions** as the publishing
source. The `Publish Bible and privacy page` workflow builds/tests the reader
and publishes one artifact:

- `/quick-search-kjv-bible/privacy.html` retains the root privacy-page URL.
- `/quick-search-kjv-bible/bible/` serves the reader.

The workflow derives its base path from Pages configuration, including custom
domains. It runs on relevant changes pushed to `main`, or manually through the
Actions tab. Node and Python run only during the build; Pages serves static
files. Android source, assets, and build tasks remain separate and unchanged.
