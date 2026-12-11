# Logos — product spec

Logos is worship presentation software for churches, in the same family as EasyWorship. It shows songs, Bible verses, slide decks, pictures and videos on a projector, and is run from the laptop screen. There are no user accounts.

The operator console follows **Mockup B**: a light interface by default, with the service plan, Preview and Live monitors side by side, and the library across the bottom.

Status key: ✅ built in v0.1.0 · 🟡 proposed, waiting for approval

---

## 1. Core

| | Feature | Notes |
|---|---|---|
| ✅ | Two windows | The operator console on the laptop and a full-screen output on the projector. |
| ✅ | Automatic projector detection | Uses the second screen when one is connected. The output moves by itself when a projector is plugged in or removed. With one screen, the output opens in a small test window. The screen can also be chosen in Settings. |
| ✅ | Projector on/off switch | In the top bar. Hides or shows the output without losing what is live. |
| ✅ | Preview and Live | Preview shows what is next and Live shows what is on the screen. Click a slide to preview it; double-click it or press Enter to show it live. After a slide goes live, Preview moves on to the next one. |
| ✅ | Black / Clear text / Logo | Buttons plus the B, C and L keys. Press again (or Esc) to return to the slide. |
| ✅ | Service plans | Several plans, each with a name. You can reorder items by dragging, remove them, duplicate a plan, and add countdown, logo screen and blank screen items. |
| ✅ | Church branding | Church name, a logo file and a welcome line, shown on the logo screen. There is an option to show a small logo in a chosen corner of every song and Bible slide. |
| ✅ | Countdown | "Service begins in 04:59" on the logo screen. |
| ✅ | Offline | Everything works without the internet. KJV is built in. |
| ✅ | Portable mode | The portable .exe keeps all data in a `Logos Data` folder next to it, so it can run from a USB stick. |
| ✅ | Daily backup | A copy of the library is saved each day, and the last 14 days are kept. |

## 2. Search everywhere (the most important feature)

| | Feature | Notes |
|---|---|---|
| ✅ | Partial-word search | `elo` finds Elohim, Eloi, belong, fellow… It ignores capitals and accents (`jesus` finds Jesús). |
| ✅ | Several words | Every word must appear, in any order: `loved world`. |
| ✅ | Exact phrases and excluded words | `"so loved the world"` matches the phrase; `shepherd -lord` leaves out verses containing "lord". |
| ✅ | Bible search | All 31,102 verses are searched in a few milliseconds, with matches highlighted. The search can be limited to the Old Testament, the New Testament or one book. |
| ✅ | Bible references | `jn 3 16`, `John 3:16-18`, `1 cor 13:4-7`, `ps 23`, `second kings 2:11` and `II Tim 3 16` all work. Typing a reference opens the whole chapter, so → keeps going past the verse. Press Enter to show it. |
| ✅ | Song search | Searches titles, lyrics, authors and CCLI numbers. Title matches come first. |
| ✅ | Media search | Searches picture, video and music file names. |
| ✅ | Slide search | Searches deck names and the text on the slides (taken from PowerPoint and PDF files). |
| ✅ | Theme search | Searches theme names. |
| ✅ | Search everything (Ctrl+K) | One box searches all of the above plus the current plan. ↑/↓ choose, Enter previews, Shift+Enter shows it live, Ctrl+Enter adds it to the plan. |
| ✅ | Keyboard-only lists | In any library search box, ↑/↓ move through the results and Enter shows the result live. After that, focus leaves the box so the arrow keys move the slides. |

## 3. Slides from PowerPoint and PDF

| | Feature | Notes |
|---|---|---|
| ✅ | Import .pptx / .ppt / .ppsx / .odp | Uses **Microsoft PowerPoint** if it is installed, so the slides look exactly like the original. Otherwise uses **LibreOffice** (free), which also looks exact. If neither is installed, Logos imports the slide text only and says so. |
| ✅ | Import PDF | Each page becomes a slide. Built in, so nothing else needs to be installed. |
| ✅ | Copy and paste | Copy a slide in PowerPoint and press Ctrl+V in Logos to add it as a picture slide; keep pasting to add more. Copying a .pptx file in File Explorer and pasting it imports the whole deck. |
| ✅ | Drag and drop | Drop .pptx, .pdf, pictures, videos, music, .txt lyrics or Bible files onto the window. |

## 4. Songs on the fly

| | Feature | Notes |
|---|---|---|
| ✅ | Paste new song | Copy lyrics from any website or document, then press **Paste new song** (or Ctrl+V anywhere). The editor opens already tidied. |
| ✅ | Tidy up | Removes chord lines and website clutter ("You might also like", "Embed", contributor counts), and moves CCLI numbers and © lines into the song details. It recognises labels such as `[Verse 1]`, `Chorus:`, `V2`, `Bridge` and `Pre-Chorus` (with or without blank lines between them), numbers unlabelled verses, and recognises a repeated chorus. |
| ✅ | Live slide preview | The editor shows the finished slides as you type. Long sections are split evenly into slides of 2–8 lines (the limit can also be turned off). |
| ✅ | Quick label buttons | Verse / Chorus / Pre-Chorus / Bridge / Tag. Ctrl+S saves; "Save and add to plan" does both. |

## 5. Keyboard control (no mouse needed)

| Key | Action |
|---|---|
| → ↓ Space PageDown | Next slide. At the end of an item it moves to the first slide of the next plan item. Works with presentation clickers. |
| ← ↑ PageUp | Previous slide (going back into the previous item when at its first slide) |
| Enter | Show the preview slide live |
| 1–9… | Type a number to jump to that slide or verse |
| Home / End | First / last slide |
| B / C / L / Esc | Black, clear text, logo, back to normal |
| Space or K on a video/music item | Play / pause. Shift+←/→ jumps 10 seconds. |
| Ctrl+K, Ctrl+F | Search everything |
| / | Search the current library tab |
| Ctrl+1…5 | Songs, Bible, Media, Slides, Themes |
| Ctrl+V | Paste lyrics, a copied slide or picture, or copied files |
| Ctrl+N | New song |
| Ctrl+Enter | Add to plan |
| F2 | Settings |

Keys still work if someone clicks on the projector window.

## 6. Themes

| | Feature | Notes |
|---|---|---|
| ✅ | Interface theme selector | Light, Dark, Midnight, Warm paper, High contrast, Match Windows, and Custom (a light or dark base plus any accent colour). It is in the top bar. |
| ✅ | Slide themes | Each slide theme sets the background (a colour, a picture or a moving video, with a darkening slider), the font, the largest text size, the text and caption colours, the alignment, a shadow and ALL CAPITALS. Text shrinks automatically to fit. Separate defaults can be set for songs and for the Bible, and a theme can be chosen for each song or each plan item. |

## 7. Media

| | Feature | Notes |
|---|---|---|
| ✅ | Pictures, videos and music | Files are used from where they are stored. Missing files are flagged when Logos starts. Videos can loop. A play/pause bar with seeking appears when a video or music item is live. |

## 8. Bibles

| | Feature | Notes |
|---|---|---|
| ✅ | KJV built in | Public domain. |
| ✅ | Import other translations | Zefania XML and Logos JSON. This is for translations the church is licensed to use, including Yoruba, Igbo and Hausa Bibles. |

---

## Proposed quality-of-life features (🟡 waiting for approval)

1. **Stage display (confidence monitor):** a third screen, or a phone or tablet, for singers and the preacher. It shows the current and next slide, the time, and a sermon timer.
2. **Phone remote:** move slides, black the screen and search from a phone on the church Wi-Fi by scanning a QR code. No app install needed.
3. **Two Bible translations on one slide:** for example, KJV with Yoruba, Igbo, Hausa or Pidgin underneath. Also works for dual-language song lyrics.
4. **Announcement loop:** pictures and slides that advance by themselves every N seconds before service, with optional background music.
5. **Livestream output:** a second output with lower-thirds (lyrics or verse in a band at the bottom) on a green or transparent background, for OBS or vMix.
6. **Instant scripture:** type a reference anywhere, even with the console in the background, and it goes straight to Preview. Useful when the preacher calls out verses.
7. **Sermon notes and points:** type the sermon outline, mixing scripture references and points, and Logos turns it into slides.
8. **Message ticker:** a scrolling line over whatever is showing, such as "Parent of child #12 to the children's church".
9. **Import from other software:** EasyWorship song database, OpenLP, OpenSong, ProPresenter and folders of plain-text songs.
10. **Song usage report:** a log of which songs were shown and when, for CCLI reporting.
11. **Undo:** undo deletes and plan edits with Ctrl+Z.
12. **Live text size and position tweaks:** Ctrl+= / Ctrl+− to resize the live text for one slide without editing the theme.
13. **Favourites and recent items:** star songs and verses, and a "recently shown" list in search.
14. **Auto-update:** Logos checks GitHub Releases and offers to install new versions.
15. **Spell-check and smart quotes in the song editor.**
