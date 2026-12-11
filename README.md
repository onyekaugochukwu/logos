# Logos

Worship presentation software for churches. Logos shows songs, Bible verses, PowerPoint/Keynote/PDF slides, pictures and videos on a projector, and you run it from your laptop screen. It works offline and has no user accounts. It runs on Windows, macOS and Linux.

## Download

See [Releases](https://github.com/onyekaugochukwu/logos/releases).

| System | File | Notes |
|---|---|---|
| Windows 10/11 | `Logos-Setup-x.y.z.exe` | Installs for the current user (no admin rights needed). |
| Windows 10/11 | `Logos-Portable-x.y.z.exe` | No install. Data is kept in a `Logos Data` folder next to the .exe, so it can run from a USB stick. |
| macOS 12+ | `Logos-x.y.z-mac-arm64.dmg` (Apple Silicon) or `-mac-x64.dmg` (Intel) | See the first-run note below. |
| Linux | `Logos-x.y.z-linux-x86_64.AppImage` or `-linux-amd64.deb` | |

**First run:** Logos isn't code-signed yet.
- **Windows:** SmartScreen may warn you. Choose **More info → Run anyway**.
- **Mac:** right-click Logos in Applications and choose **Open**, then **Open** again. If macOS says the app is damaged, run `xattr -cr /Applications/Logos.app` in Terminal once.
- **Linux AppImage:** make it executable (`chmod +x Logos-*.AppImage`) and run it.

Logos **never updates itself**. When a new version is out, it shows a small notice and you decide whether to download it.

## Highlights

- **Search everything** (Ctrl+K). Partial words work, so `elo` finds Elohim, Eloi and belong. It searches songs, lyrics, nine built-in Bibles, file names, slide text and themes.
- **Bible references** such as `jn 3 16` or `1 cor 13:4-7`. Press Enter and the verse is on screen. **Two translations** can be shown on one slide.
- **Instant scripture**: press Ctrl+Alt+B over any app, type `rom 8 28` and press Shift+Enter, and the verse is live.
- **PowerPoint, Keynote and PDF.** Exact slides (through PowerPoint, Keynote or LibreOffice), or copy and paste slides.
- **Songs.** Paste lyrics from any website, add a second language, or import from EasyWorship, OpenLP, OpenSong, ProPresenter 6 and SongSelect.
- **Run the whole service from the keyboard**, a clicker, or the **phone remote** (scan a QR code, no app needed).
- **Stage display** for singers and the preacher (next slide, clock, sermon timer, messages), on a screen or a tablet.
- **Livestream lower thirds** for OBS/vMix.
- **Announcement loops** with background music, a **scrolling message** ("Parent of child #12…"), and **sermon notes** that turn into slides.
- **Undo**, **starred and recent items**, and a **song usage report** (CSV for CCLI).
- **Themes** for the console (Light, Dark, Midnight, Warm paper, High contrast, Custom) and for the slides.

See [SPEC.md](SPEC.md) for the full feature list.

## Bibles

Built in (public domain): **KJV, ASV, BBE, BSB, Darby, Douay-Rheims, WEB, WEB British Edition, YLT.**

To add another translation, go to Settings → Bibles → **Add a Bible…**, or drop the file onto Logos. Accepted formats:

- **eBible.org** downloads: the **USFX**, **USFM** or **VPL** `.zip` (no need to unzip). eBible.org has Yoruba (`yor`), Igbo (`ibo`), Hausa (`hausa`) and Nigerian Pidgin (`pcm`), and 1,000+ more translations.
- **OSIS** XML (CrossWire, [open-bibles](https://github.com/seven1m/open-bibles))
- **Zefania** XML
- **OpenSong** XML Bibles
- **CSV/TSV** (book, chapter, verse, text) and **JSON** (Logos or scrollmapper layout)

Only add translations your church is allowed to use. NIV, NKJV, ESV, AMP and similar need a licence.

## Develop

```bash
npm install
npm start          # run the app
npm test           # search, Bible formats, references, lyrics and song-import tests
```

Build packages (each on its own system):

```bash
npm run dist:win         # Windows: installer + portable
npm run dist:mac         # macOS: .dmg for Intel and Apple Silicon
npm run dist:linux       # Linux: AppImage + .deb
npm run dist:win:linux   # Windows packages from Linux (installer via makensis, no Wine needed)
```

The GitHub workflow in `.github/workflows/release.yml` builds all three systems when a `v*` tag is pushed (or a release is published with a new tag) and attaches the files to that release.

To rebuild the bundled Bibles, run `npm run bibles -- <folder with the source files>`. The sources are seven1m/open-bibles and scrollmapper/bible_databases.

### Layout

```
src/main/       main process: windows, projector detection, storage, imports, web server, update notice
src/renderer/   operator console (index.html, app.mjs), projector output (output.html), instant-scripture box (quick.html)
src/renderer/lib/
  search.mjs         partial-word search, highlighting, ranking
  bible.mjs          book names, reference parser, verse search, verse slides
  bible-formats.mjs  USFX, USFM, VPL, OSIS, Zefania, OpenSong, CSV, JSON readers
  lyrics.mjs         paste clean-up, section labels, slide splitting, second language
  render.mjs         draws a slide on a 1920×1080 stage (output + monitors)
  ui-themes.mjs      console colour themes
src/web/        phone remote, stage display and livestream pages (served on port 4316)
data/bibles/    built-in public-domain Bibles
build/          icons, NSIS installer script, Mac signing hook
```

## Licences

The app code is MIT-licensed. The built-in Bibles and sample hymns are in the public domain. When you add copyrighted song lyrics or Bible translations, your church needs the appropriate licences (for example CCLI).
