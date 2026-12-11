# Logos — product spec

Logos is worship presentation software for churches, in the same family as EasyWorship. It shows songs, Bible verses, slide decks, pictures and videos on a projector, and is run from the laptop screen. There are no user accounts. It runs on Windows, macOS and Linux.

The operator console follows **Mockup B**: a light interface by default, with the service plan, Preview and Live monitors side by side, and the library across the bottom.

Status key: ✅ built · 🆕 new in 0.2.0

---

## 1. Core

| | Feature | Notes |
|---|---|---|
| ✅ | Two windows | The operator console on the laptop and a full-screen output on the projector. |
| ✅ | Automatic projector detection | Uses the second screen when one is connected. The output moves by itself when a projector is plugged in or removed. With one screen, the output opens in a small test window. The screen can also be chosen in Settings. |
| ✅ | Projector on/off switch | In the top bar. Hides or shows the output without losing what is live. |
| ✅ | Preview and Live | Click a slide to preview it; double-click it or press Enter to show it live. After a slide goes live, Preview moves on to the next one. |
| ✅ | Black / Clear text / Logo | Buttons plus the B, C and L keys. Press again (or Esc) to return to the slide. |
| ✅ | Service plans | Several plans. You can reorder items by dragging, remove them, duplicate a plan, and add countdown, logo screen, blank screen and announcement loop items. |
| ✅ | Church branding | Church name, logo and welcome line, shown on the logo screen. There is an option to show a small logo in a corner of every song and Bible slide. |
| ✅ | Countdown before service | |
| ✅ | Offline | Everything works without the internet. |
| ✅ | Portable mode | The portable .exe keeps all data in a `Logos Data` folder next to it. |
| ✅ | Daily backup | A copy of the library is saved each day, and the last 14 days are kept. |
| 🆕 | Windows, macOS and Linux builds | Windows installer and portable .exe; Mac .dmg (Intel and Apple Silicon); Linux AppImage and .deb. |

## 2. Search everywhere

| | Feature | Notes |
|---|---|---|
| ✅ | Partial-word search | `elo` finds Elohim, Eloi, belong… It ignores capitals and accents. |
| ✅ | Several words | Every word must appear, in any order. `"exact phrase"` matches the phrase and `-word` leaves out results containing it. |
| ✅ | Bible search | All 31,102 verses are searched in a few milliseconds, with matches highlighted. The search can be limited to the Old Testament, the New Testament or one book. |
| ✅ | Bible references | `jn 3 16`, `1 cor 13:4-7`, `ps 23`, `II Tim 3 16`. 🆕 Book names in the translation's own language work too (e.g. Yoruba "Johanu 3:16"). |
| ✅ | Songs, media, slide text, themes | Each library tab has its own search box. |
| ✅ | Search everything (Ctrl+K) | 🆕 With an empty box it shows **Starred** and **Recently shown**. |
| ✅ | Keyboard-only lists | ↑/↓ choose a result, Enter shows it live, then the arrow keys move the slides. |

## 3. Slides from PowerPoint, Keynote and PDF

| | Feature | Notes |
|---|---|---|
| ✅ | PowerPoint import | Uses Microsoft PowerPoint (Windows), 🆕 **Keynote** (Mac — free on every Mac) or LibreOffice (any system), so the slides look exactly like the original. If none of these is installed, Logos imports the slide text only. |
| ✅ | PDF import | Built in. |
| ✅ | Copy and paste | Ctrl+V adds a copied slide or picture; a copied .pptx file is imported as a deck. |
| ✅ | Drag and drop | Slides, pictures, videos, music, lyrics, songs from other software and Bible files can be dropped onto the window. |

## 4. Songs

| | Feature | Notes |
|---|---|---|
| ✅ | Paste new song | Copy lyrics anywhere and press Ctrl+V. Chords and website clutter are removed and sections are labelled automatically. |
| ✅ | Live slide preview while editing | |
| 🆕 | Second language | Add a second-language version of the lyrics (e.g. Yoruba, Igbo, Hausa) using the same section labels. It shows under the first language on each slide. |
| 🆕 | Import from other software | **EasyWorship 6/7** (choose its Data folder), **OpenLP** (OpenLyrics XML export), **OpenSong**, **ProPresenter 6** (.pro6), **CCLI SongSelect** (.usr and .txt), and folders of plain-text songs. Songs already in Logos are skipped. |
| 🆕 | Song usage report | Logs each song once per day when it goes live. Report by month or custom dates (title, author, CCLI number, times used) and save it as CSV for CCLI reporting. |

## 5. Bibles

| | Feature | Notes |
|---|---|---|
| 🆕 | Built-in public-domain Bibles | KJV, ASV, BBE (Basic English), BSB (Berean Standard), Darby, Douay-Rheims (DRA), WEB, WEB British Edition and YLT. |
| 🆕 | Import formats | eBible.org downloads (**USFX, USFM or VPL .zip, imported without unzipping**), OSIS, Zefania XML, OpenSong XML Bibles, CSV/TSV and JSON. eBible.org has Yoruba, Igbo, Hausa and Nigerian Pidgin translations. |
| 🆕 | Two translations on one slide | e.g. KJV with Yoruba underneath. The reference shows both ("John 3:16 (KJV / YOR)"). |

## 6. Keyboard control (no mouse needed)

| Key | Action |
|---|---|
| → ↓ Space PageDown | Next slide; at the end of an item, the next plan item. Works with presentation clickers. |
| ← ↑ PageUp | Previous slide |
| Enter | Show the preview slide live |
| 1–9… | Jump to slide or verse number |
| Home / End | First / last slide |
| B / C / L / Esc | Black, clear text, logo, back to normal |
| Space or K on a video/music item | Play / pause. Shift+←/→ jumps 10 seconds. |
| 🆕 Ctrl+= / Ctrl+− / Ctrl+0 | Live text bigger / smaller / back to normal (for that item only) |
| 🆕 Ctrl+Shift+↑/↓ | Move the live text up or down |
| 🆕 Ctrl+Z / Ctrl+Y | Undo / redo library and plan changes |
| 🆕 Ctrl+D | Star the selected item |
| 🆕 M | Scrolling message |
| 🆕 T | Start/pause the sermon timer |
| 🆕 Ctrl+Alt+B (Cmd+Option+B on Mac) | **Instant scripture**: a small box appears over any app — type `rom 8 28`, then Enter to preview or Shift+Enter to show it live |
| Ctrl+K, Ctrl+F, / | Search everything / search this tab |
| Ctrl+1…5 | Songs, Bible, Media, Slides, Themes |
| Ctrl+V, Ctrl+N, Ctrl+Enter, F2 | Paste, new song, add to plan, Settings |

## 7. Themes

| | Feature | Notes |
|---|---|---|
| ✅ | Interface theme selector | Light, Dark, Midnight, Warm paper, High contrast, Match Windows, and Custom (any accent colour). |
| ✅ | Slide themes | Background (a colour, a picture or a moving video), font, size, colours, alignment, shadow and capitals. Separate defaults can be set for songs and for the Bible. |

## 8. More screens and devices (new in 0.2.0)

| | Feature | Notes |
|---|---|---|
| 🆕 | Stage display (confidence monitor) | On a third screen, in a window, or on any tablet or phone browser. Shows the current slide (both languages), the next slide, the clock, a sermon timer (count up, or count down turning amber in the last 2 minutes and red when time is up), and messages to the stage such as "5 minutes left". |
| 🆕 | Phone remote | Switch it on in Tools → Phone remote and scan the QR code on the church Wi-Fi; no app to install. It has big Next/Back buttons, Black/Clear/Logo, the plan, song and Bible search, text size, the sermon timer, stage messages and the scrolling message. Changes need a 4-digit PIN. It is off by default. |
| 🆕 | Livestream output | Lower thirds (song and Bible text in a band) for OBS or vMix. Use it as a transparent **browser source** (`http://127.0.0.1:4316/stream`) or as a window on a key colour (green by default). Position, size, colours and see-through level can be changed, and songs and Bible text can be switched on or off. Pictures, videos, black and logo screens never reach the stream. |

## 9. During the service (new in 0.2.0)

| | Feature | Notes |
|---|---|---|
| 🆕 | Announcement loop | A plan item made from a slide deck and/or pictures from Media, with N seconds per slide and optional background music. It loops until something else goes live; the music fades out then. |
| 🆕 | Scrolling message | A red band over whatever is showing, e.g. "Parent of child #12…". It scrolls 1, 2, 3 or 5 times, or until hidden; you choose the speed, and recent messages can be picked again. The top bar shows when one is on screen. |
| 🆕 | Sermon notes | Type the outline: a blank line makes a new slide, a line that is only a reference becomes the verses, `#` makes a heading and `-` a bullet. It is stored as a slide deck, so it is searchable and can be added to plans. |
| 🆕 | Live text size and position | See Ctrl+= / Ctrl+− / Ctrl+Shift+↑/↓ above. Shown in the Live caption ("text 120%"). |

## 10. Library care (new in 0.2.0)

| | Feature | Notes |
|---|---|---|
| 🆕 | Undo / redo | The last 60 changes: songs, plans, themes, media, slide decks, imports and deletes. |
| 🆕 | Starred and recently shown | Ctrl+D or ☆ Star. Starred songs have their own filter in Songs, starred passages show in the Bible tab, and both lists appear in Ctrl+K. |
| 🆕 | Update notice | Checks GitHub a few seconds after start and every 6 hours. If a new version is out, a small banner offers What's new, Download (opens the release page), Later and Skip this version. **Logos never downloads or installs updates by itself.** Checks can be turned off in Settings, and there is a Check now button. |

---

## Ideas for later

- Song key/chord charts for the band on the stage display
- Multiple campuses / sharing a library over the network
- Proper code signing (Windows certificate, Apple Developer ID) to remove the first-run warnings
