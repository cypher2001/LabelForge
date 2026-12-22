# LabelForge

**Design and print labels on Phomemo thermal printers, straight from your browser.** No drivers, no phone app, no account. It connects over Bluetooth or USB.

### [Open LabelForge](https://labelforge2.vercel.app)

[![Live app](https://img.shields.io/badge/live-labelforge2.vercel.app-ea580c)](https://labelforge2.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Support LabelForge on Ko-fi](https://img.shields.io/badge/Support%20LabelForge-Ko--fi-ff5e5b?logo=kofi&logoColor=white)](https://ko-fi.com/hackerhomelab)

![Designing an asset tag in LabelForge](screenshot.png)

- **Everything a label needs** - text, barcodes, QR codes, pictures, PDFs, shapes and 115 icons
- **QR codes that do something** - join a Wi-Fi network, save a contact, call, email or open a link, from a short form
- **Numbered runs** - print 1 to 500 and carry on from 501 tomorrow, or fill labels from a CSV
- **Twelve starting points** - asset tags, shipping, Wi-Fi, cables, jars, price tags and more
- **Millimetres or inches** - for the label, the grid and every element on it
- **Drag files in** - drop a picture, PDF, CSV or saved label onto the page
- **Yours to keep** - labels stay in your browser, one button backs them all up, and it works offline
- **Phone friendly** - the same tools with a touch layout, light or dark, in five colors

<table>
  <tr>
    <td width="50%"><img src="screenshot-templates.png" alt="The template gallery with twelve starting points"><br><b>Start from a template</b></td>
    <td width="50%"><img src="screenshot-qr.png" alt="Filling in a form to make a Wi-Fi QR code"><br><b>Make a Wi-Fi code from a form</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshot-dark.png" alt="A numbered label in dark mode"><br><b>Number a run of labels, here in dark mode</b></td>
    <td width="50%" align="center"><img src="screenshot-mobile.png" alt="LabelForge on a phone" width="220"><br><b>On a phone</b></td>
  </tr>
</table>

**On this page:** [Quick start](#quick-start) | [Printers](#supported-printers) | [Features](#features) | [Numbered runs](#numbered-label-runs) | [Shortcuts](#keyboard-shortcuts) | [Development](#development) | [User manual](docs/manual.md)

## Quick Start

Open [labelforge2.vercel.app](https://labelforge2.vercel.app) in Chrome, click **Connect** to pair with your printer via Bluetooth (or **USB** for PM-241), design your label, and click **Print**.

To run it yourself, serve `src/web/` and open it in Chrome. Web Bluetooth requires HTTPS or localhost, so a plain file:// URL will not work:

```bash
cd src/web
python3 -m http.server 8080
# Open http://localhost:8080 in Chrome
```

A full walkthrough with screenshots lives in the [user manual](docs/manual.md), also served alongside the app at `/docs/manual.html`.

**Requires:** Chrome, Edge, or another Chromium-based browser. Web Bluetooth is not available in Firefox or Safari. Android Chrome is supported with full touch UI; iOS is not supported. PM-241 printers require USB (WebUSB).

## Supported Printers

LabelForge knows how to talk to all of these. **Confirmed** means someone has printed on one and said so. If yours works, [say so](https://github.com/cypher2001/LabelForge/issues/new?title=Printer%20report%3A%20(your%20printer%20model)%20works) and it gets added here and in the app.

| Model | Width | Notes | Confirmed |
|-------|-------|-------|-----------|
| P12 / P12 Pro | 12mm | Continuous tape label maker | Not yet |
| A30 | 12-15mm | Continuous tape, faster print speed | Not yet |
| M02 / M02S / M02X | 48mm (384px) | Mini pocket printers, continuous paper | Not yet |
| M02 Pro | 53mm (626px) | 300 DPI high-resolution mini printer | Not yet |
| M03 | 53mm (432px) | Mini sticker printer | Not yet |
| T02 | 48mm (384px) | Mini sticker printer | Not yet |
| M04S / M04AS | 53/80/110mm | 300 DPI multi-width printer (select paper size in settings) | Not yet |
| M102 | 48mm (384px) | Print Master/M120-class protocol | Q485 over Bluetooth ([report](https://github.com/cypher2001/LabelForge/pull/3)) |
| M110 / M110S / M120 | 48mm (384px) | Narrow label makers; choose M110S yourself in Print Settings, as it does not advertise its model name | Not yet |
| M200 / M250 | 75mm (608px) | Mid-size labels | Not yet |
| M220 / M221 | 72mm (576px) | Wide labels | Not yet |
| M260 | 72mm (576px) | Wide label maker | Not yet |
| D30 / D35 / D50 / D110 | 12-15mm | Smart mini label makers (rotated protocol) | Not yet |
| Q30 / Q30S | 12-15mm | Similar to D30 | Not yet |
| PM-241 / PM-241-BT | 102mm (4") | Shipping labels, USB only (TSPL protocol) | Not yet |

The app auto-detects your printer model from the Bluetooth device name and configures the correct protocol, print width, DPI, and label presets. If auto-detection fails, you can manually select your model in Print Settings, or the app will prompt you on first connection.

D-series printers print labels rotated 90° - the app handles this automatically. PM-241 printers use Bluetooth Classic (not BLE), so use the USB connection instead.

### M102 / Q485 notes

The built-in M102 profile also matches the common clone names `Q306`, `Q481`, `Q485`, `Q009`, `Q244`, `Q451`, and `Q592`.

- It uses the Print Master/M120-class protocol, not the M110 `ESC N`/`1F F0` flow.
- The raster is 384 dots wide and right-aligned for the 40mm-on-48mm-head layout.
- A five-dot (0.625mm) vertical registration offset is applied by adding blank rows at the top. The bottom edge is preserved for edge-to-edge designs; the last 0.6mm may extend into the label gap.
- This firmware answers status queries with `01 01`, so LabelForge skips battery/paper/firmware/serial queries for M102.
- On Linux, Chrome may not expose Web Bluetooth by default. Enable `chrome://flags/#enable-experimental-web-platform-features` and restart Chrome.

If a connection repeatedly fails after the printer was previously paired, remove the stale BlueZ bond and restart Bluetooth:

```bash
bluetoothctl remove <MAC>
sudo systemctl restart bluetooth
```

## Features

**Design Elements** - Text (multiple fonts including local system fonts, sizes, styles, alignment, background colors), images with scale/aspect lock, barcodes (Code 128, EAN-13, UPC-A and Code 39), QR codes, shapes (rectangle, ellipse, triangle, line) with solid, dithered grayscale, and stroke fills, and 115 searchable icons for shipping, warnings, kitchen, home, cables and tools. Icons are vectors, so they print crisp at any size. The warning icons are for everyday use and are not certified safety labels.

**QR Codes for Wi-Fi, Contacts and More** - Select a QR code and click **Wi-Fi, contact, phone and more**. Fill in a short form and the code is written the way phones expect, with awkward characters in names and passwords handled for you. Open it again later to change one thing. On a Wi-Fi label, the network name and password printed beside the code change with it.

**Editing** - Drag to move, corner/edge resize handles, rotation. Multi-select (Shift+click on the canvas or in the Elements list), grouping (Ctrl/Cmd+G), undo/redo, keyboard nudge, layer ordering, copy and paste, including images from the clipboard (Ctrl/Cmd+C, Ctrl/Cmd+V).

**Align & Distribute** - With two or more elements selected, the **Align** toolbar button lines them up by left, centre, right, top, middle or bottom edge. With three or more, it can also space them evenly across or down, equalising the gaps between elements rather than between their centres, so uneven sizes still look evenly spaced. Alignment uses each element's visual bounding box, so rotated elements line up by what you see.

**Label Sizes** - Preset sizes for each printer type, round labels, custom dimensions. Auto-switches based on connected printer. Multi-label rolls with clone or individual zone modes.

**Millimetres or Inches** - Set **Units** in Print Settings. Inch mode offers common US stock as presets (4x6, 4x3, 4x2, 3x2, 2.25x1.25, 2x1, 1.5x1, 1x1, 1x0.5), filtered to what your printer is wide enough to print, and custom sizes accept decimals like `2.25`. It covers label sizes, the grid, the rulers, and the position and size of each element. Only the display and input change - designs are stored and printed at identical dimensions either way, so switching units never resizes anything.

**Templates & Batch Printing** - Variable fields with `{{FieldName}}` syntax, CSV import and export, preview grid, and batch printing with progress tracking and per-label copies. A run that stops part way can be finished without repeating labels.

**Incremental Numbering** - Print a run of sequentially numbered labels without building a CSV, and pick up where the last run finished rather than reissuing numbers already stuck to something. See [Numbered Label Runs](#numbered-label-runs) below.

**Fit Check** - A field renders on the canvas as `{{SN}}`, which says nothing about how wide the real value will be, so text sized against it can overflow once the data lands. Fit Check swaps in the longest value each element will ever hold, so a design that fits under it fits every label in the run.

**Instant Expressions** - Dynamic values evaluated at print time with `[[expression]]` syntax, usable in text, barcodes, and QR codes:

| Expression | Result |
|------------|--------|
| `[[date]]` | Current date, `YYYY-MM-DD` |
| `[[time]]` | Current time, `HH:mm:ss` |
| `[[datetime]]` / `[[dt]]` | Both, `YYYY-MM-DD HH:mm:ss` |
| `[[timestamp]]` / `[[ts]]` | Unix milliseconds |
| `[[year]]` `[[month]]` `[[day]]` | Date parts, zero-padded |
| `[[hour]]` `[[minute]]` `[[second]]` | Time parts, zero-padded (`[[min]]` and `[[sec]]` also work) |

Add a custom format after a pipe - `[[date|MM/DD/YYYY]]`, `[[dt|DD.MM.YY hh:mm A]]`. Tokens: `YYYY YY MM M DD D HH H hh h mm m ss s A a Z`.

**Print Preview** - Toggle dither preview to see exact thermal print output before printing.

**Autosave** - The label you are working on is kept in your browser as you edit, images and serial-number data included, and is there again after a reload, a crash or a closed tab. Each tab keeps its own label. The status bar says *Autosaved*, or warns you if the browser will not allow it. **New** clears the label and keeps the paper size; **Save** is still how you keep a design under a name.

**Export** - Save/load designs to browser storage, export/import as JSON, export to PDF or PNG.

**Back Up Everything** - **Export > Back up everything** saves every label, custom printer, roll preset, numbering history and setting to one file. Open that file from **Load**, or drop it on the page, to put it all back in this browser or another one. Restoring only adds: a label you already have is never replaced, and a numbered run never goes back to numbers already printed. The file holds everything on your labels, Wi-Fi passwords included, so keep it somewhere private.

**Drag Files In** - Drop a picture or PDF and it lands where you let go. Drop a CSV and it fills the label's fields, or tells you which ones to add. Drop a saved label and it opens, asking first if that would replace yours.

**Share as a Link** - **Export > Share as a link** gives you an address that opens a copy of the label. The label itself is packed into the part of the address after the `#`, which browsers never send to a server, so nothing is uploaded and nothing expires. Rows of data stay out unless you tick the box. Opening a link never replaces your own label without asking. Labels with large pictures are too big for a link; export those as JSON.

**Works Offline** - After the first visit the app opens and prints without an internet connection. Chrome and Edge can also install it as an app (**Install app** in the status bar or the phone menu). Everything it needs is served from the same place, with no requests to other sites. The manual still needs a connection.

**Print Position** - If your printer lands a millimetre or two off, print the test frame from Print Settings, measure the gap, and enter the correction. It applies to everything you print.

**Printer Reports** - After the first label on a printer model, the app asks once whether it came out right. A yes or a no can become a GitHub issue with the printer and settings filled in, which you read before sending. It never includes what is on the label or the printer's serial number.

**Template Gallery** - Start from something rather than a blank label. Twelve built-in starters - asset tag, shipping, cable, storage jar, freezer, price tag, fragile, electrical panel, high voltage, guest Wi-Fi, parts bin and name badge - alongside thumbnails of everything you have saved, each rendered from the real design rather than a stock image. The asset tag and cable label ship with a `{{SN}}` field already in place, so they drop straight into the series generator.

**Grid, Snapping & Rulers** - An optional grid over the label, snap-to-grid while dragging, and rulers along the top and left edges ticked in your chosen unit. Spacing is entered in that unit too and stored in millimetres, so switching between mm and inches re-labels it rather than changing it. Snapping only applies while the grid is visible - snapping to an invisible grid feels broken rather than helpful.

**Grouped Toolbar & Empty State** - Tools sit in labelled clusters rather than one flat row of eighteen buttons, with the element-creating actions carrying the accent and Delete the only destructive colour. A blank label shows a starting point instead of nothing, with shortcuts to add text, a QR code or a barcode, or to load a saved design.

**Light & Dark Themes** - A token-based palette with a forge-orange accent, switchable from the header and remembered between visits. It follows your system preference on first load and is applied before first paint, so there is no flash of the wrong theme. Label previews stay paper-white in both themes, because a label is paper.

**Colorways** - Ember (the forge-orange default), Ocean, Forest, Orchid and Graphite. Pick one from the swatches in the header, or under **Colorway** in Print Settings on smaller screens. It colours the whole window around the panels as well as the accents, applies at once, is independent of light/dark (each colorway carries its own values for both), and is remembered between visits. The panels themselves stay neutral, and printed labels are never affected.

**Mobile** - Touch UI with pinch-to-zoom, two-finger pan, and slide-up property panels. Designing, templates, the series generator and printing all work; grouping and the align tools are desktop-only.

**Printer Status** - Live battery level, paper status, firmware version, and serial number with auto-query on connect.

## Numbered Label Runs

To print 100 labels numbered 1 to 100 - serial numbers, asset tags, ticket stubs - you don't need a CSV.

1. **Add a field.** In a text element, click the purple **+ {{Field}}** button in the Properties panel, type a name like `SN`, and press Enter. You can also type `{{SN}}` yourself, wrapped in whatever else you need: `Item {{SN}}`.
2. **Reuse it wherever the number should appear.** Add a QR code and pick `{{SN}}` from its own **+ {{Field}}** dropdown, or embed it in a URL: `https://example.com/{{SN}}`. Any elements sharing a field name stay in lockstep, so the printed number and the number the QR encodes always match. Give elements *different* field names and each gets its own counter.
3. **Generate.** A purple **Template** button appears in the toolbar once a field is detected. Click it, then **Manage Data** > **Generate Series**.

Set how many labels you want, then configure each field:

| Setting | What it does |
|---------|--------------|
| Start | First number in the run |
| Step | Added per label; negative counts down |
| Digits | Zero-pads to this width, so `3` prints `001` |
| Prefix / Suffix | Literal text around the number, e.g. `SN-` |
| Same on every label | Pin the field to one fixed value instead of counting - useful for a batch or lot code |

Sample values update live under each field (`SN-001, SN-002, SN-003 ... SN-100`), so you can check the run before committing to it. **Existing data** chooses whether the run replaces the current records or is appended to them, which lets you build a run in stages or mix generated numbers with an imported CSV.

### Picking up where you left off

Once a run has printed, the app remembers where each field reached. Reopen **Generate Series** and Start is already set past the last printed number, with a note saying what it is continuing after - so printing 1-100 today and coming back tomorrow gives you 101 onward instead of a second set of 1-100.

The position comes from the values that actually reached the printer, so a run cancelled at label 63 resumes at 64, not 101. Use **Start over** next to that note to forget the history and begin the field again.

Click **Generate** to fill the table. Before printing, hit **Show Longest Values** under Fit Check in the template panel - the canvas switches to the widest value each element will ever hold, so you can confirm a ten-digit serial still fits. The Properties panel keeps showing the editable `{{SN}}` text while the canvas previews real data.

Then **Preview Labels** to check the result, or **Print All** to print the run with a progress bar you can cancel.

**If a run stops part way** - you cancel it, the printer drops out, or the browser closes - a bar at the top says how far it got, and is still there after a reload. **Continue** prints only the labels that are left. The app knows what it sent, not what came out, so if the paper ran out first you can go back to the last good label before continuing.

## Custom Printer Definitions

You can add, edit, and override printer definitions through **Print Settings > Manage Printers**. This lets you:

- **Add new printers** not yet in the built-in list with your own protocol, width, DPI, and alignment settings
- **Override built-in printers** to adjust settings like alignment or width for your specific hardware
- **Set auto-detect patterns** so your custom definitions are recognized automatically by BLE device name

Custom definitions are saved in your browser's localStorage and take priority over built-ins. Modified built-in printers can be reset to defaults at any time.

Built-in definitions are loaded from `printers.json` at startup.

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| `Ctrl/Cmd + D` | Duplicate selected |
| `Ctrl/Cmd + G` | Group selected |
| `Ctrl/Cmd + Shift + G` | Ungroup |
| `Ctrl/Cmd + C` | Copy selected |
| `Ctrl/Cmd + V` | Paste an image from the clipboard, or the copied elements |
| `Delete / Backspace` | Delete selected |
| `Arrow keys` | Nudge by 1px |
| `Shift + Arrow keys` | Nudge by 10px |
| `Shift + Click` | Add to selection |
| `?` | Show the shortcuts in the app |

## Connection Tips

When the Bluetooth device picker appears, select the device showing a **signal strength indicator**. Devices listed without signal strength may be cached/ghost entries that won't connect properly.

## Project Structure

```
labelforge/
├── src/
│   └── web/
│       ├── index.html     # Main UI
│       ├── app.js         # Application logic
│       ├── canvas.js      # Canvas rendering & dithering
│       ├── elements.js    # Element management
│       ├── handles.js     # Selection handles
│       ├── storage.js     # localStorage persistence
│       ├── draft.js       # Autosaved label, kept in IndexedDB
│       ├── print-run.js   # Progress of a batch, so a stopped run can be finished
│       ├── print-offset.js # Print position adjustment
│       ├── feedback.js    # "Did it print OK?" reports
│       ├── share.js       # Labels as links, and checking the ones that arrive
│       ├── backup.js      # One file with everything, and putting it back
│       ├── qr-content.js  # What Wi-Fi, contact and other QR codes say
│       ├── icons.js       # Built-in icons
│       ├── starters.js    # Built-in template gallery designs
│       ├── templates.js   # Fields, CSV, expressions, series generation
│       ├── units.js       # Millimetre/inch conversion and formatting
│       ├── ble.js         # Web Bluetooth transport
│       ├── usb.js         # WebUSB transport
│       ├── printer.js     # Print protocols
│       ├── printers.json  # Built-in printer definitions and confirmed reports
│       ├── constants.js   # Shared constants and label presets
│       ├── sw.js          # Offline copy of the app
│       ├── manifest.webmanifest # Lets browsers install the app
│       ├── icons/         # App icons
│       ├── vendor/        # Libraries and fonts, see THIRD-PARTY.md in there
│       ├── _headers       # Cloudflare Pages cache headers
│       ├── docs/          # User manual, served at /docs/manual.html
│       └── utils/
│           ├── bindings.js   # Event binding helpers
│           ├── errors.js     # Error handling
│           └── validation.js # Input validation
├── tests/                 # Playwright suite, also generates manual screenshots
├── docs/                  # User manual source and screenshots
├── vercel.json            # Vercel deployment config
└── README.md
```

All geometry is stored in millimetres at 8 px/mm (203 DPI). Inches are a display and input layer in `units.js`, so the canvas and print paths never see a unit setting.

## Development

The app has no build step. Serve `src/web/` and reload.

Tests are Playwright end-to-end specs that drive the real UI in Chromium:

```bash
npm install
npx playwright install chromium   # first run only
npm test                          # headless
npm run test:headed               # watch it drive the browser
```

Printing is tested against a simulated Bluetooth printer (`tests/helpers/fake-printer.ts`), which runs the real pairing and protocol code but cannot show how a real device behaves. Try printing changes on hardware too.

The suite starts its own static server on port 8081, so nothing needs to be running first. It doubles as the screenshot generator for the user manual - running it rewrites the images under `docs/screenshots/`, so check those diffs before committing them.

### When a printer report comes in

Reports arrive as issues titled *Printer report: (model) works*. To mark the printer as confirmed, add a line to `reports` near the top of `src/web/printers.json`, and update the table in this file:

```json
{ "printer": "m110", "model": "M110", "connection": "Bluetooth", "link": "https://github.com/cypher2001/LabelForge/issues/12" }
```

`printer` is the `id` of the definition further down the same file. No `?v=` change is needed, because that file is always fetched fresh.

## Deployment

The app is a static site - there is nothing to build and no runtime dependencies. Serve the contents of `src/web/` over HTTPS (Web Bluetooth will not work over plain HTTP).

Two host configs live in the repo, and they do not interfere with each other:

- `src/web/_headers` - cache headers for Cloudflare Pages, which serves `src/web` as the site root.
- `vercel.json` - points Vercel at `src/web`, skips the install and build steps, and sets the same cache headers. No dashboard configuration is needed; leave Vercel's Root Directory at the repository root so this file is picked up.

Both keep `index.html` uncached while allowing `.js` to be cached indefinitely, which is why every module is loaded through a `?v=` cache-buster.

### Visitor analytics

`index.html` carries the Vercel Web Analytics snippet. It records page views only - no cookies, no `localStorage`, no fingerprinting, and no cross-site identifier - and the figures are private to the project owner's Vercel dashboard. Nothing is surfaced in the app.

It has to be switched on under **Analytics** in the Vercel project dashboard; until then `/_vercel/insights/script.js` 404s and the snippet does nothing. The same is true on localhost and on the Cloudflare Pages deploy, where that path does not exist at all - the request fails, `defer` swallows it, and the app is unaffected. `tests/01-getting-started.spec.ts` runs against a plain local server, so the 404 path is exercised on every test run.

**When you change a module, bump its `?v=` everywhere it is imported.** Browsers hold `.js` for a year under `immutable` and will not revalidate, so a new `app.js` paired with a stale dependency fails at module-link time and the whole app goes dead - no canvas, no working buttons. Every import must carry a version, and all importers of a module must agree on it; `tests/10-module-versions.spec.ts` enforces both.

**Then update the same address in `PRECACHE` in `sw.js`**, which lists what is kept for offline use. `tests/27-offline.spec.ts` fails if the two differ. The offline copy is not used on localhost, so it never hides a change while you work; open `/?pwa` to try it there.


## Support the Project

If LabelForge is useful to you, consider [supporting HackerHomeLab on Ko-fi](https://ko-fi.com/hackerhomelab) to help fund ongoing development.

## What's New Since the Fork

LabelForge keeps the original's printer support and design tools, and adds production-run features, unit and layout precision, a rebuilt interface, and a much wider safety net:

- **Incremental numbering** - print a run of sequentially numbered labels without building a CSV, and resume where the last run finished rather than reissuing numbers already stuck to something
- **Finish a stopped run** - print only the labels that are left after a cancel, a lost connection or a reload
- **Fit Check** - render each element with the longest value it will ever hold, so a design that fits under it fits every label in the run
- **Millimetres or inches** - for labels and every element on them, with inch presets for common US stock; display-only, so switching units never resizes a design
- **Align & distribute** - edge alignment and even spacing by visual bounding box, so rotated elements line up by what you see
- **Grid, snapping & rulers** - optional grid, snap-while-dragging, and rulers ticked in your chosen unit
- **Autosave** - the label on screen survives a reload or a crash, separately in each tab
- **Template gallery** - twelve built-in starters plus live thumbnails of your saved designs, each rendered from the real design
- **Light & dark themes, and five colorways that colour the whole window** - applied before first paint, remembered between visits, with label previews staying paper-white because a label is paper
- **Rebuilt toolbar and empty state** - labelled clusters instead of one flat row of eighteen buttons, and a blank label that offers a starting point
- **Share a label as a link** - the design is inside the link, with no server and no account
- **Works offline, and installs as an app** - with every library and font served by the app itself
- **QR codes from a form** - Wi-Fi, contact, phone, email and link, read back into the form when you reopen one
- **Back up everything** - one file with every label and setting, restored without replacing anything
- **Drag files in** - pictures, PDFs, CSVs, saved labels and backups
- **Confirmed printers** - a list of which models people have actually printed on
- **Icons** - 115 of them, printed as crisp vectors
- **Print position adjustment** - with a test frame to measure against
- **Printer reports** - one question after a first print, and a filled-in GitHub issue if you want to send it
- **CSV export and per-label copies** added to the existing template and batch printing
- **Honest mobile scope** - the original claimed complete parity; grouping and align are desktop-only and now say so
- **Tests grown from 6 spec files to 32**, including an enforced module cache-buster check that catches the stale-import failure which otherwise kills the whole app on reload
- **An actual licence** - MIT, plus a NOTICE recording what this derives from

## Acknowledgements

LabelForge began as a fork of [transcriptionstream/phomymo](https://github.com/transcriptionstream/phomymo), with early contributions from Brendan Matkin and Alec Holmes.

Printer protocol research: [vivier/phomemo-tools](https://github.com/vivier/phomemo-tools), [yaddran/thermal-print](https://github.com/yaddran/thermal-print), and ooki1jp (M04AS/M04S).

Libraries: JsBarcode, node-qrcode, jsPDF, PDF.js, Tailwind CSS. Icons: Material Design Icons by Pictogrammers. Fonts from Google Fonts. Licences are in [THIRD-PARTY.md](src/web/vendor/THIRD-PARTY.md).

## License

MIT - see [LICENSE](LICENSE). Derivation and third-party credits are recorded in [NOTICE](NOTICE).
