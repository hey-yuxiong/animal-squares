# Animal Squares — YouTube Playables Launch & Submission Kit

**Package Version:** `v1.0.9`
**Game Bundle:** [animal-squares-youtube-v1.0.9.zip](../../dist/animal-squares-youtube-v1.0.9.zip) (`0.83 MiB` zip / `1.17 MiB` unpacked / `26` files / max file `bundle.js` `509.1 KiB`)
**Structured Metadata:** [metadata.json](./metadata.json)

---

## 1. Store Metadata (Copy-Paste Ready for Playables Developer Portal)

### Basic Details
- **Game Title:** `Animal Squares`
- **Default Language:** `English (en-US)` (also supports in-game switch to `Simplified Chinese (zh-CN)`)
- **Primary Genre:** `Puzzle`
- **Secondary Genres / Tags:** `Logic`, `Casual`, `Board & Card`, `Single-player`, `Shikaku`, `Polyomino`, `Brain Teaser`
- **Short Description (75 chars, clean — no superlatives/badges):**
  > Divide the grid by number to reveal cute animals in this cozy logic puzzle.

### Full Description (Zero External Links / Zero Platform Boasts / 13+ General Audience)
> Animal Squares is a cozy Shikaku-inspired logic puzzle designed for relaxing brain training on both desktop and mobile.
>
> Drag across the grid to divide it into clean rectangles so each region contains exactly one number matching its tile count. Every solved region reveals an adorable illustrated animal friend.
>
> Key Features:
> - Classic Mode: Hundreds of handcrafted and procedurally verified grid puzzles scaling from quick 4x4 warm-ups to deep 9x9 logic challenges, featuring Ice, Lock, Arrow, Seed, Mystery, and Precision rule twists.
> - Polyomino Pro Mode: 50 handcrafted L-shape and T-shape tile-fitting puzzles with drag-or-tap placement and instant rotation (R / Space / Right-click on desktop, tap on mobile).
> - Daily Puzzle: A fresh puzzle every day with streak progress and automatic cloud save.
> - Animal Atlas & Companions: Unlock 16 illustrated animals, discover Shiny editions, and choose your companion for gentle gameplay perks.
> - Seamless Cross-Device Play: Adaptive responsive layout across portrait, square, and widescreen viewports with instant YouTube Playables cloud sync.

---

## 2. Audience, Content Rating (IARC) & Privacy Declaration

- **Made for Kids (COPPA / YouTube Kids):** **No — General Audience (`13+`)**
  - Position as a classic Japanese Shikaku logic & brain-training puzzle for general audiences (teens & adults).
- **Expected IARC Ratings:** `ESRB E (Everyone)` / `PEGI 3` / `USK 0` / `ClassInd L`
  - Violence / Fear / Gambling / Profanity / Sexual Content: **None**
  - User-Generated Content / Chat / Multiplayer Voice: **None**
  - Purchases / Microtransactions (IAP): **None**
  - External Links / Social Sharing UI: **None** (all third-party share buttons removed on YouTube target)
- **Data & Privacy:**
  - Personal data collected: **None**
  - External network requests: **None** (strict self-contained bundle, zero third-party telemetry/CDN/clock fetches)
  - Cloud Save API: Uses only `ytgame.game.saveData()` / `ytgame.game.loadData()` (JSON payload `< 16 KiB`, well under YouTube's `3 MiB` cap)

---

## 3. Accessibility Tags Checklist

Select the following in the Playables Developer Portal:
- Single-finger touch / mouse-only playable
- No timed pressure in standard Classic, Polyomino, and Daily modes
- Color-independent puzzle solving (every clue is numeric + every animal has a unique silhouette)
- Separate BGM and SFX toggles synced automatically with `ytgame.system.isAudioEnabled()` / `onAudioEnabledChange()`
- Responsive UI scaling across all supported aspect ratios (`9:32` through `32:9`)

---

## 4. Visual Store Assets Inventory

All artwork strictly obeys YouTube Playables guidelines: **zero third-party logos, zero promotional badges ("Free", "#1", "Best"), zero Chinese characters, high-resolution crisp exports**.

### A. Multi-Aspect-Ratio Key Art Thumbnails & Clean Icons

| Asset Role | File | Resolution | Aspect | Purpose |
| :--- | :--- | :---: | :---: | :--- |
| Landscape Hero Thumbnail | [thumbnail-16x9.png](./thumbnail-16x9.png) | `1920 x 1080` | `16:9` | Desktop/mobile shelf hero card & feature banner |
| Landscape Compact JPG | [thumbnail-16x9-1280x720.jpg](./thumbnail-16x9-1280x720.jpg) | `1280 x 720` | `16:9` | Lightweight portal/pitch preview (`89 KB`) |
| Square Store Thumbnail | [thumbnail-1x1.png](./thumbnail-1x1.png) | `1024 x 1024` | `1:1` | Square Playables shelf card |
| Vertical Feed Poster | [thumbnail-2x3.png](./thumbnail-2x3.png) | `1000 x 1500` | `2:3` | YouTube Playables vertical browse card |
| Clean Textless Icon (HD) | [icon-1024.png](./icon-1024.png) | `1024 x 1024` | `1:1` | Textless square app emblem (full-bleed safe for circle/squircle masks) |
| Clean Textless Icon (Compact) | [icon-512.png](./icon-512.png) | `512 x 512` | `1:1` | Compact portal icon |

**Preview — 16:9 Hero Thumbnail (`1920x1080`):**

<img src="./thumbnail-16x9.png" width="560" alt="Animal Squares 16:9 Hero Thumbnail" />

**Preview — 1:1 Square Thumbnail (`1024x1024`) & Clean Textless Icon (`1024x1024`):**

<img src="./thumbnail-1x1.png" width="320" alt="Animal Squares 1:1 Square Thumbnail" /> <img src="./icon-1024.png" width="320" alt="Animal Squares 1024x1024 Textless Icon" />

**Preview — 2:3 Vertical Poster (`1000x1500`):**

<img src="./thumbnail-2x3.png" width="260" alt="Animal Squares 2:3 Vertical Poster" />

### B. Authentic English Live Gameplay Screenshots

Captured directly from the production `dist/animal-squares-youtube` bundle in headless Chrome:

| Scene | File | Resolution | Aspect |
| :--- | :--- | :---: | :---: |
| Desktop Home | [screenshot-desktop-home-16x9.png](./screenshot-desktop-home-16x9.png) | `1280 x 720` | `16:9` |
| Desktop Classic Mode | [screenshot-desktop-classic-16x9.png](./screenshot-desktop-classic-16x9.png) | `1280 x 720` | `16:9` |
| Desktop Polyomino Pro Mode | [screenshot-desktop-poly-16x9.png](./screenshot-desktop-poly-16x9.png) | `1280 x 720` | `16:9` |
| Desktop Animal Atlas | [screenshot-desktop-atlas-16x9.png](./screenshot-desktop-atlas-16x9.png) | `1280 x 720` | `16:9` |
| Mobile Portrait Classic Mode | [screenshot-mobile-classic-9x16.png](./screenshot-mobile-classic-9x16.png) | `720 x 1280` | `9:16` |

<img src="./screenshot-desktop-classic-16x9.png" width="560" alt="Desktop Classic Mode" />
<img src="./screenshot-desktop-poly-16x9.png" width="560" alt="Desktop Polyomino Mode" />
<img src="./screenshot-desktop-atlas-16x9.png" width="560" alt="Desktop Animal Atlas" />
<img src="./screenshot-mobile-classic-9x16.png" width="260" alt="Mobile Portrait Gameplay" />

---

## 5. Technical Certification Checklist & Reviewer Notes

Include these notes in the **Release Notes / Reviewer Instructions** box when submitting:

1. **YouTube Playables SDK v1 Lifecycle:**
   - Calls `ytgame.game.firstFrameReady()` immediately upon first canvas frame.
   - Hydrates cloud state via `ytgame.game.loadData()`, queries `ytgame.system.getLanguage()`, then calls `ytgame.game.gameReady()`.
   - Persists all gameplay progress (cleared levels, stars, hints, check-in, daily puzzle, animal atlas, companion, settings) via `ytgame.game.saveData()`.
2. **Pause / Resume & Audio Mute Sync:**
   - Subscribes to `ytgame.system.onPause()` / `onResume()` (strictly halts `requestAnimationFrame`, suspends audio, pauses timers, flushes cloud save; does NOT rely on `visibilitychange` on YouTube).
   - Respects `ytgame.system.isAudioEnabled()` on boot and updates live via `ytgame.system.onAudioEnabledChange()` independently of in-game mute toggles.
3. **Strict CSP & Zero External Network Calls:**
   - Bundle contains `0` calls to `eval()`, `new Function()`, or `navigator.language`.
   - Zero 404 requests and zero third-party network traffic verified under strict CSP (`default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'`).
4. **Controls for QA Testing:**
   - **Classic Mode:** Click-and-drag across grid cells to draw a rectangle matching the enclosed number. Click any placed rectangle to remove it.
   - **Polyomino Mode:** Drag or click-to-place pieces from the tray onto matching numbers; press `R`, `Space`, right-click, or click **Rotate** to rotate 90 degrees.
   - **Modals:** Click outside or press `Esc` to dismiss modals (never intercepts browser fullscreen exit).

---

## 6. Partner Onboarding / Pitch Email Template (If Portal Access Not Yet Enabled)

> **Subject:** YouTube Playables Submission Inquiry — Animal Squares (HTML5 Logic Puzzle, SDK v1 Ready)
>
> Hi YouTube Playables Team,
>
> We would like to submit our HTML5 cozy logic puzzle game, **Animal Squares**, for YouTube Playables.
>
> **Quick Facts:**
> - **Genre:** Cozy Logic / Shikaku & Polyomino Puzzle (Single-player, General Audience 13+)
> - **Package Size:** 0.83 MiB zipped / 1.17 MiB unpacked (max single file 508 KiB), instant load, zero external network dependencies, strict-CSP verified
> - **SDK Integration:** Fully integrated with YouTube Playables SDK v1 (`firstFrameReady`, `gameReady`, `loadData`/`saveData`, `onPause`/`onResume`, `isAudioEnabled`/`onAudioEnabledChange`, `sendScore`, rewarded & interstitial ad hooks)
> - **Responsive UX:** Full desktop (mouse, wheel, keyboard shortcuts) and mobile touch support across portrait, square, and widescreen viewports (`9:32` to `32:9`)
>
> We have our SDK v1 production `.zip` build, multi-aspect-ratio thumbnails (`16:9`, `1:1`, `2:3`), and gameplay preview materials ready for immediate review. Please let us know the next steps to access the Playables Developer Portal and upload our build.
>
> Best regards,
> [Your Name / Studio Name]
> [Contact Email]
