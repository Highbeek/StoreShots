# StoreShots

**App Store and Google Play screenshots in every size and language.**

Turn raw app screenshots into App Store and Google Play marketing screenshots: device frame, caption, background, every required size, one ZIP. Everything runs in your browser.

Making store screenshots usually means a design file per size, copy-pasted captions and a lot of manual exporting. Here you drop in the raw screenshots once, style each slide, and export every store size in one go.

## Features

- **Drop, paste or pick** PNG/JPG/WebP screenshots. Each one becomes a slide.
- **Captions**: title plus optional subtitle. Text auto-fits (wraps, then shrinks) to the caption area. Enter adds a manual line break.
- **Backgrounds**: solid colour, linear gradient (two colours plus angle) or an image with a darkening slider.
- **Device frames**: a generic modern iPhone-style frame (pill cut-out) and a generic Android frame (punch-hole), in a dark or light finish, or no frame. Frames are drawn in code. No Apple or Google device artwork is used. On iPad sizes, phone frames turn into a generic tablet frame.
- **Layouts**: caption above, caption below, tilted (device rotated and bleeding off the bottom), two devices (a second screenshot behind the first).
- **Highlighted words**: wrap words in `**double asterisks**` (or select them and press ⌘B) to draw them in the slide's highlight colour: `Every naira, at a **glance**`. Works in every language and in the translator CSV.
- **Panorama backgrounds**: one gradient (three colours) or wide image that flows across the slides, as if they stood side by side, so the listing reads as one strip when people swipe.
- **Store preview** (`P`): your slides at real size in a generic App Store search result, App Store product page and Google Play listing on a phone. The search view shows how many pixels tall each headline is there, and warns under 10px.
- **Project files**: Project → Save project file (⌘S) writes one `.storeshots` file with the project, its images and its uploaded font. Open it (⌘O) in any browser to carry on or keep a backup.
- **Fonts**: pick one of eight bundled fonts (Inter, Plus Jakarta Sans, DM Sans, Montserrat, Outfit, Nunito, Space Grotesk, Playfair Display), the system font, or upload your own `.ttf`, `.otf`, `.woff` or `.woff2`. The font applies to every slide. Bundled fonts are served by the app itself, so exports look the same on every computer. Characters a font lacks (Japanese, Arabic…) fall back to system fonts.
- **Languages**: give every slide a caption per language (28 to choose from, including right-to-left Arabic and Hebrew). Untranslated fields fall back to the main language. Japanese, Chinese and Thai captions wrap between words even though those languages don't use spaces.
- **Translator CSV**: download every caption as a spreadsheet with one column per language, have it translated, and import it back. Slides are matched by id, so reordering in between is fine.
- **Pre-upload check**: the export dialog lists what the stores will reject (more than 10 App Store screenshots, fewer than 2 or more than 8 on Google Play) and what probably needs fixing: missing screenshots or translations, captions too long to fit in some language or size, screenshots that get enlarged enough to look blurry, and text with low contrast against its background.
- **Apply to all**: copy one slide's background, frame, layout or text colour to every slide.
- **Live preview** of all slides side by side, at any of the export sizes. The preview uses the same renderer as the export, so what you see is what you get.
- **One-click export** of every slide at every selected size, as a ZIP with a folder per size.
- **Saved automatically** in your browser. Reload and your project is still there.
- **Keyboard friendly** (press `?` in the app):

| Keys | Action |
| --- | --- |
| `←` / `→` | Select previous / next slide |
| `Alt` + `←` / `→` | Move slide |
| `A` | Add screenshots |
| `⌘/Ctrl` + `D` | Duplicate slide |
| `Delete` / `Backspace` | Remove slide (with undo) |
| `⌘/Ctrl` + `Z` | Undo remove |
| `⌘/Ctrl` + `V` | Paste an image as a new slide |
| `E` | Export (with the pre-upload check) |
| `L` | Languages |
| `P` | Store preview |
| `⌘/Ctrl` + `S` / `O` | Save / open project file |
| `⌘/Ctrl` + `B` | In a caption: highlight the selected words |

## Getting started

```bash
npm install
npm run dev
```

On first visit the app loads a sample project ("Ledgerly", a made-up budgeting app whose screens are drawn in code) that shows every layout, frame and background type. **Load sample** brings it back; **New** starts empty.

Other scripts:

```bash
npm test          # vitest: layout maths, size table, PNG encoder, persistence, languages, CSV, checks
npm run typecheck # tsc only, no build
npm run build     # type-check and production build into dist/
npm run lint      # oxlint
```

## Export sizes

All sizes are portrait. The four marked **default** are selected for new projects; the others can be ticked in the export dialog. The export check warns when an App Store export leaves out the required 6.3" iPhone size.

| Store | Slot | Size (px) | Default | Notes |
| --- | --- | --- | --- | --- |
| App Store | iPhone 6.9" | **1320 × 2868** | ✓ | "iPhone with Dynamic Island (large display)": 17 Pro Max, 16 Pro Max, Air, etc. |
| App Store | iPhone 6.9" | 1290 × 2796 | | Also accepted for the 6.9" slot |
| App Store | iPhone 6.3" | **1206 × 2622** | ✓ | "iPhone with Dynamic Island (medium display)": 17, 17 Pro, 16, 15, etc. **The iPhone size App Store Connect requires** |
| App Store | iPhone 6.3" | 1179 × 2556 | | Also accepted for the 6.3" slot |
| App Store | iPhone Duo outer | 1398 × 2034 | | Outer (folded) display. Required from April 2027 for apps built with the iOS 27.1 SDK; earns a "made for iPhone Duo" badge |
| App Store | iPhone Duo inner | 2007 × 2853 | | Inner (unfolded) display; a separate slot from the outer one |
| App Store | iPhone 6.5" | 1284 × 2778 | | "iPhone with Face ID (large display)": 14 Plus, 13 Pro Max, etc. Only needed if you don't upload 6.9"
| App Store | iPhone 6.5" | 1242 × 2688 | | Also accepted for the 6.5" slot |
| App Store | iPad 13" | **2064 × 2752** | ✓ | Required if the app runs on iPad. iPad Pro (M4/M5), iPad Air (M2 and later) |
| App Store | iPad 13" | 2048 × 2732 | | Also accepted for the 13" slot |
| Google Play | Phone | **1080 × 1920** | ✓ | 9:16 portrait at the 1080px minimum Google recommends for promotion eligibility |
| Google Play | Phone | 1440 × 2560 | | Higher-resolution 9:16 |

Rules from the sources that the app follows:

- **Apple**: at least one screenshot for the 6.3" iPhone (and for iPad 13" if the app runs on iPad), 1 to 10 screenshots per device size, `.jpeg`, `.jpg` or `.png`, **no alpha channels or transparency**. Apple also accepts 1260 × 2736 for 6.9" (not exported here). If you only upload the 6.9" set, App Store Connect can scale it down for smaller iPhones. The 6.5" set is required only when you don't provide 6.9".
- **Google Play**: JPEG or **24-bit PNG (no alpha)**, up to 8 MB each, each side between 320 and 3,840 px, long side at most 2.3× the short side, 2 to 8 phone screenshots. For promotion eligibility, at least four screenshots at 1080 px minimum (9:16 portrait: 1080 × 1920).

Because `canvas.toBlob('image/png')` always writes an alpha channel, the app has its own small PNG encoder ([`src/lib/png.ts`](src/lib/png.ts)) that writes 8-bit RGB (colour type 2) using the browser's built-in `CompressionStream`. Typical exports are 0.1 to 0.9 MB per image, well under Google's 8 MB limit.

On iPhone Duo sizes, phone frames are drawn as a generic foldable (on iPad sizes, as a generic tablet). Phone screenshots are cover-cropped to fit the wider screen, so for a real Duo listing add Duo screenshots as separate slides.

**Sources** (checked 26 November 2026, Apple re-checked 30 November 2026 for the 6.3" requirement and iPhone Duo — the fetch of that page was partly summarised, so confirm these on Apple's page before a release; stores change these, so check again before a big release):

- Apple, *Screenshot specifications*, App Store Connect Help: <https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications>
- Google, *Add preview assets to showcase your app*, Play Console Help: <https://support.google.com/googleplay/android-developer/answer/9866151>

The size table lives in [`src/lib/sizes.ts`](src/lib/sizes.ts) and is pinned by tests in [`src/lib/sizes.test.ts`](src/lib/sizes.test.ts).

### ZIP layout

```
ledgerly-sample-store-screenshots.zip
├── README.txt
├── app-store/
│   ├── iphone-6.9in_1320x2868/01-every-naira-at-a-glance.png …
│   ├── iphone-6.5in_1284x2778/…
│   └── ipad-13in_2064x2752/…
└── google-play/
    └── phone_1080x1920/…
```

Files are numbered in slide order, so they upload in the right order.

With more than one language, each store folder gets a folder per language, and file names use the main-language title so every language lines up:

```
app-store/de-DE/iphone-6.9in_1320x2868/01-every-naira-at-a-glance.png
google-play/ja-JP/phone_1080x1920/01-every-naira-at-a-glance.png
```

Language codes are BCP 47 tags (`fr-FR`, `ja-JP`, …). Most match both stores, but a few differ (Apple uses `zh-Hans` where Google Play uses `zh-CN`), so check the store's list when uploading.

## Privacy

Everything happens on your device:

- Screenshots are decoded, drawn and exported with the Canvas API in your browser. **No image is uploaded anywhere** and the app makes no network requests of its own.
- The project (captions, colours, layout choices) is saved in `localStorage`. The images are saved in your browser's IndexedDB, because `localStorage`'s ~5 MB limit can't hold real screenshots. Unused images are cleaned up when the app starts.
- Fonts are bundled with the app ([Fontsource](https://fontsource.org), SIL Open Font License) and load from the app's own origin, never from a font CDN. An uploaded font is stored in IndexedDB next to the images.
- Images are cleaned out of IndexedDB when no project uses them, but never while another tab of the app is open, since that tab's project may still need them.
- **New** clears the project. Clearing site data in your browser removes everything.

## How it works

| File | Role |
| --- | --- |
| `src/lib/layout.ts` | Pure layout maths: device placement per layout, rotated-bounds fitting, frame geometry, cover-crop, gradient lines |
| `src/lib/text.ts` | Word wrap and auto-fit for captions (measure function injected, so it is testable without a canvas) |
| `src/lib/render.ts` | Draws one slide onto any 2D canvas context, in output pixels |
| `src/lib/png.ts` | RGB PNG encoder (adaptive per-row filters, CRC32, zlib via `CompressionStream`) |
| `src/lib/export.ts` | Renders every slide × size, zips them with JSZip |
| `src/lib/project.ts` | Project model, defaults, validation, `localStorage` persistence |
| `src/lib/imageStore.ts` | IndexedDB image storage |
| `src/lib/fonts.ts` | Caption fonts: bundled list, fallbacks, loading before render/export, uploaded fonts via `FontFace` |
| `src/lib/highlight.ts` | `**highlight**` markup: parsing, mapping colours onto wrapped lines, ⌘B toggling |
| `src/lib/projectFile.ts` | `.storeshots` project files (ZIP with project.json and the images/font) |
| `src/lib/locales.ts` | Languages: caption per language with fallback, add/remove/make-main, export folder names |
| `src/lib/csv.ts` | RFC 4180 CSV, captions export and import |
| `src/lib/checks.ts` | Pre-upload check: store limits, translations, caption overflow, blur, contrast |
| `src/lib/sample.ts` | The sample project, with fake app screens drawn in code |

All layout values are fractions of the target canvas, so one slide design scales from 1080 px to 2752 px without drift. Tests check every layout × frame × size combination: the caption stays on canvas, devices keep their aspect ratio, devices don't cover the caption, and rotated devices stay inside the canvas edges.

**Tip:** iPad slides reuse your phone screenshots, cover-cropped into a tablet frame. For a real iPad listing, add iPad screenshots as separate slides and export just the iPad size for them.

## Later: a Figma plugin

The rendering core (`layout.ts`, `text.ts`, `sizes.ts`) has no DOM or React dependencies, so it could power a Figma plugin later. The plugin would take a frame of raw screenshots and generate one Figma frame per slide and size, with real text layers and vector device frames, so designers can keep editing. Nothing like that is built yet.

## Tech

Vite, React 19 and TypeScript. JSZip for the ZIP. Fontsource variable fonts. Vitest for tests. No backend.
