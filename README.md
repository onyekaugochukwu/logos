# Logos

Worship presentation software for churches. Logos shows songs, Bible verses, PowerPoint/PDF slides, pictures and videos on a projector, and you run it from your laptop screen. It works offline and has no user accounts.

**Download:** see [Releases](https://github.com/onyekaugochukwu/logos/releases).
- `Logos-Setup-x.y.z.exe` installs Logos for the current Windows user (no admin rights needed) and adds Start-menu and desktop shortcuts.
- `Logos-Portable-x.y.z.exe` runs without installing. Your library is kept in a `Logos Data` folder next to the .exe, so you can carry it on a USB stick.

Windows 10 or 11 (64-bit). Windows may show a SmartScreen warning because the app isn't code-signed yet. If it does, choose **More info → Run anyway**.

## Highlights

- **Search everything** (Ctrl+K). Partial words work, so `elo` finds Elohim, Eloi and belong. It searches songs, lyrics, the Bible, file names, slide text and themes.
- **Bible references** such as `jn 3 16`, `1 cor 13:4-7` or `ps 23`. Press Enter and the verse is on the screen.
- **PowerPoint and PDF.** Import a deck (you get exact slides if PowerPoint or LibreOffice is installed), or copy slides in PowerPoint and press Ctrl+V.
- **Paste a new song.** Copy lyrics from any website and press Ctrl+V. Chords and clutter are removed, and verses and choruses are labelled.
- **Run the whole service from the keyboard.** The arrow keys move through slides and on to the next plan item. B, C and L give a black screen, clear text and the logo screen. Presentation clickers work too.
- **Themes.** Choose Light, Dark, Midnight, Warm paper, High contrast or a custom accent colour for the console. Slide themes control backgrounds (colour, picture or video), fonts and colours.
- **Church branding.** Your logo, church name and welcome line appear on a logo screen. A countdown can show before the service.

See [SPEC.md](SPEC.md) for the full feature list and the proposed next features.

## Develop

```bash
npm install
npm start          # run the app
npm test           # search, Bible-reference and lyrics tests
```

Build Windows packages:

```bash
npm run dist:win         # on Windows: installer + portable via electron-builder
npm run dist:win:linux   # on Linux/macOS: portable via electron-builder, installer via NSIS (needs makensis)
```

### Layout

```
src/main/       main process: windows, projector detection, storage, PowerPoint import
src/renderer/   operator console (index.html, app.mjs) and projector output (output.html)
src/renderer/lib/
  search.mjs    partial-word search, highlighting, ranking
  bible.mjs     book names, reference parser, verse search
  lyrics.mjs    paste clean-up, section labels, slide splitting
  render.mjs    draws a slide on a 1920×1080 stage (output + monitors)
  ui-themes.mjs console colour themes
data/bibles/    built-in KJV (public domain)
build/          icon and NSIS installer script
```

## Licences

The app code is MIT-licensed. The built-in King James Version text is in the public domain. The sample hymns (Amazing Grace, It Is Well with My Soul, Holy, Holy, Holy, Blessed Assurance and Abide with Me) are also in the public domain. When you add copyrighted song lyrics or Bible translations, your church needs the appropriate licences (for example CCLI).
