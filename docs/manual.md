# LabelForge User Manual

A guide to designing and printing labels with the LabelForge label designer.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Adding Elements](#adding-elements)
3. [Element Properties](#element-properties)
4. [Arranging a Label](#arranging-a-label)
5. [Label Sizes and Rolls](#label-sizes-and-rolls)
6. [Saving and Exporting](#saving-and-exporting)
7. [Templates and Batch Printing](#templates-and-batch-printing)
8. [Print Settings](#print-settings)
9. [Custom Printer Definitions](#custom-printer-definitions)
10. [Keyboard Shortcuts](#keyboard-shortcuts)

---

## Getting Started

Open the app in Chrome, Edge, or another Chromium-based browser. The app works on desktop and Android - iOS is not supported due to Web Bluetooth limitations.

![App loaded](screenshots/01-getting-started/01-app-loaded.png)

### The Interface

The interface has three main areas:

- **Toolbar** (top) - Buttons to add elements, undo/redo, arrange, start from a template, save/load, and export. Buttons that do not apply to the current selection are dimmed
- **Canvas** (center) - Your label design area with zoom controls
- **Properties Panel** (right) - Edit the selected element's properties

![Interface overview](screenshots/01-getting-started/02-interface-overview.png)

### Colours and Dark Mode

The coloured dots at the top change the colour of the window. On smaller screens, use **Colorway** in Print Settings instead. The moon button switches to dark mode. Both choices are remembered, and neither affects what is printed.

![Dark mode](screenshots/13-theme/02-dark.png)

### Starting From a Template

Click **Templates** to start from a ready-made design: an asset tag, shipping label, cable label or storage jar. Designs you have saved appear below them.

![Template gallery](screenshots/16-gallery/01-gallery.png)

### Your Work Is Kept

The label you are working on is saved in your browser as you edit, and comes back after a reload or a crash. The status bar at the bottom says **Autosaved** once it is stored.

Click **New** to clear the label and start again on the same paper size. Click **Save** to keep a design under a name, so you can load it again later.

### Connecting a Printer

1. Click **Connect** in the top toolbar
2. Select your Phomemo printer from the Bluetooth device picker
3. The app auto-detects your printer model and configures the correct settings

You can also use **USB** for PM-241 shipping label printers by switching the connection type dropdown.

---

## Adding Elements

Use the toolbar buttons to add elements to your label. Each element appears on the canvas and can be dragged, resized, and rotated.

### Text

Click **Text** to add a text element. It starts in inline edit mode - type your text and click outside to finish.

![Text element added](screenshots/02-adding-elements/01-text-element-added.png)

### Barcodes

Click **Barcode** to add a barcode. The default format is Code 128 - change it in the properties panel.

![Barcode added](screenshots/02-adding-elements/02-barcode-element-added.png)

### QR Codes

Click **QR** to add a QR code. Enter any text or URL in the properties panel.

![QR code added](screenshots/02-adding-elements/03-qr-element-added.png)

### Shapes

Click **Shape** to open the shape menu, then pick from rectangle, ellipse, triangle, or line.

![Shape dropdown](screenshots/02-adding-elements/04-shape-dropdown.png)

![Rectangle added](screenshots/02-adding-elements/05-rectangle-element-added.png)

### Images

Click **Image** to import a picture from your device. Images can be scaled and dithered for thermal printing. You can also paste one from the clipboard with Ctrl/Cmd+V.

![Image added](screenshots/02-adding-elements/06-image-element-added.png)

### Multiple Elements

You can add as many elements as you need. Use the layer buttons (Raise/Lower) to control which elements appear on top.

![All elements](screenshots/02-adding-elements/07-all-elements-on-canvas.png)

---

## Element Properties

Click any element on the canvas to select it. The properties panel on the right updates to show that element's settings.

### Text Properties

Text elements have the most options: font family, size, bold/italic/underline, text color, background color, horizontal and vertical alignment, word wrap, and auto-scale.

![Text properties panel](screenshots/03-element-properties/01-text-properties-panel.png)

Change the text content in the textarea and adjust styling with the buttons and inputs below.

![Text modified](screenshots/03-element-properties/02-text-properties-modified.png)

### Barcode Properties

Set the barcode data and format (Code 128, EAN-13, UPC-A, or Code 39). You can toggle the text display below the barcode.

EAN-13 and UPC-A numbers end in a check digit. For UPC-A you can type 11 digits and LabelForge adds the last one, or type all 12. If the number is not valid for the format, the barcode is replaced by a message saying so.

![Barcode properties](screenshots/03-element-properties/03-barcode-properties-panel.png)

![Barcode modified](screenshots/03-element-properties/04-barcode-properties-modified.png)

### QR Code Properties

Enter the data to encode. The QR code auto-sizes based on content length.

![QR properties](screenshots/03-element-properties/05-qr-properties-panel.png)

![QR modified](screenshots/03-element-properties/06-qr-properties-modified.png)

### Shape Properties

Choose the shape type, fill style (solid, dithered grayscale, or none), stroke color, stroke width, and corner radius (rectangles only).

![Shape properties](screenshots/03-element-properties/07-shape-properties-panel.png)

![Shape modified](screenshots/03-element-properties/08-shape-properties-modified.png)

### Position and Size

All elements share position (X, Y), size (Width, Height), and rotation controls at the top of the properties panel. You can type exact values or drag elements on the canvas.

![Position properties](screenshots/03-element-properties/09-position-properties.png)

---

## Arranging a Label

### Selecting Several Elements

Hold **Shift** and click to select more than one element, or use the **Elements** list. **Group** keeps them together as one, and **Ungroup** separates them again.

### Aligning and Spacing

With two or more elements selected, **Align** lines them up by an edge or by their centres. With three or more, it can also space them evenly across or down.

![Align menu](screenshots/11-align/01-align-dropdown.png)

Grouping and aligning are only available in the desktop layout.

### Grid and Rulers

Click **Grid** to show a grid, snap elements to it while dragging, and show rulers along the label. Spacing uses the unit chosen in Print Settings. Snapping only works while the grid is showing, and the grid is never printed.

![Grid and rulers](screenshots/15-grid/01-grid-and-rulers.png)

---

## Label Sizes and Rolls

Choose a size from the dropdown at the top. The list changes to suit the connected printer. Choose **Custom** to type your own width and height, or to make a round label.

### Rolls With Several Labels Side by Side

Choose **Multi-Label Roll** and set the size of one label, how many there are across, and the gap between them.

With **Clone Mode** on, you design one label and it is copied to the others. Turn it off to design each position separately. A batch run then fills each position with the next record instead of repeating the same one across the row.

---

## Saving and Exporting

- **Save** - Keeps the design in this browser under a name
- **Load** - Opens a saved design, or imports one from a JSON file
- **Export** - Downloads the design as JSON, or the label as a PDF or PNG

Saved designs live in this browser only, so clearing its data removes them. Export anything important as JSON to keep a copy elsewhere or move it to another computer.

---

## Templates and Batch Printing

Templates let you print multiple labels with different data - like name badges, product labels, or address labels.

### Creating Template Fields

Use `{{FieldName}}` syntax in any text, barcode, or QR code element. For example, type `{{Name}} - ${{Price}}` in a text element.

When template fields are detected, a purple **Template** button appears in the toolbar.

![Template field in text](screenshots/04-templates-batch/01-template-field-in-text.png)

### Template Panel

Click the template button to open the template panel, which shows your detected fields and data management options.

![Template panel](screenshots/04-templates-batch/02-template-panel-open.png)

### Importing Data

Click **Manage Data** to open the data dialog. You can import a CSV file or manually add rows.

![Empty data dialog](screenshots/04-templates-batch/03-template-data-dialog-empty.png)

Click **Import CSV** and select your file. The CSV headers should match your field names (e.g., `Name,Price`).

![CSV imported](screenshots/04-templates-batch/04-csv-data-imported.png)

### Generating a Numbered Series

To print a run of labels numbered 1 to 100 - serial numbers, asset tags, ticket stubs - you do not need a CSV. Put the same field in every element that should carry the number, and let the app fill in the values.

1. Add a text element containing a field, for example `Item {{SN}}`.
2. Add a QR code that uses the same field in its data, for example `https://example.com/{{SN}}`.
3. Open **Manage Data** and click **Generate Series**.

![Generate Series dialog](screenshots/07-series-generator/02-series-dialog-configured.png)

Set **Labels** to the number you want to print, then configure each field:

- **Start** - the first number in the run.
- **Step** - how much to add per label. A negative step counts down.
- **Digits** - pads with leading zeros, so `3` prints `001`.
- **Prefix** / **Suffix** - text wrapped around the number, such as `SN-`.
- **Same on every label** - use one fixed value instead of counting, handy for a batch or lot code.

Sample values appear under each field as you type, so you can see the run before generating it. **Existing data** chooses whether the run replaces the current records or is added to them.

Click **Generate** to fill the table, then **Preview Labels** to check the result or **Print All** to print the run.

![Generated records](screenshots/07-series-generator/03-generated-records.png)

Because the text and the QR code both use `{{SN}}`, the printed number and the code it encodes stay in step on every label.

### Checking That Values Fit

A field renders on the canvas as `{{SN}}` - six characters, regardless of what the real value looks like. Size your text against that and a ten-digit serial will overflow the label without warning.

Open the template panel and click **Show Longest Values** under Fit Check. Every templated element switches to the longest value it will ever hold, drawn from the records you have loaded, so what you see is the worst case. Resize the text until that fits and every label in the run fits.

![Fit check on the canvas](screenshots/08-fit-check/01-longest-value-on-canvas.png)

Each element is measured on its own, so a label carrying two different fields shows the longest value for each. The properties panel keeps showing the real `{{SN}}` text, so you can still edit the field while the canvas previews the data. Click the button again to switch back.

Fit Check needs data to measure - generate a series or import a CSV first.

### Previewing Labels

Click **Preview** to see all your labels rendered with the data. Click any thumbnail to see it full-size.

![Preview grid](screenshots/04-templates-batch/05-preview-grid.png)

### Batch Printing

Click **Print All** to print every label in sequence. A progress indicator shows the current label being printed. You can cancel at any time.

### Finishing a Stopped Run

If a run stops part way, because you cancelled it, the printer dropped out or the browser closed, a bar at the top of the window says how far it got. Click **Continue** to print only the labels that are left.

LabelForge knows which labels it sent, not which ones came out. If the paper ran out first, check the last good label and change the number under **Continue from label** before printing.

![Finishing a stopped run](screenshots/22-resume-run/01-finish-run.png)

**Start over** prints the whole run again from the first label. Loading another design, importing or generating new data, or clicking **New** drops the stopped run.

---

## Print Settings

Click the **gear icon** in the toolbar to open print settings.

![Print settings dialog](screenshots/05-print-settings/01-print-settings-dialog.png)

### Millimetres or Inches

LabelForge works in millimetres by default. If your label stock is sold in inches, set **Units** to `Inches (in)` in Print Settings.

The size dropdown then leads with common inch stock - 4x6, 4x3, 4x2, 3x2, 2.25x1.25, 2x1, 1.5x1, 1x1 and 1x0.5 - filtered to the sizes your printer is wide enough to print, so a 48mm mini printer will not offer you a 4-inch label. Your printer's metric presets stay below, relabelled in inches. Custom sizes accept decimals, so a 2.25 inch label can be typed as `2.25`.

The setting only changes how sizes are displayed and entered. Labels are stored and printed at exactly the same dimensions either way, so switching units never resizes a design.

### Choosing a Printer Model

The **Printer Model** dropdown lists all supported printers. The default is **Auto-detect**, which identifies your printer from its Bluetooth name.

![Printer dropdown](screenshots/05-print-settings/02-printer-model-dropdown.png)

If auto-detection doesn't work (e.g., your printer broadcasts a serial number instead of a model name), select your model manually.

![Printer selected](screenshots/05-print-settings/03-printer-selected.png)

#### M102 / Q485

The M102 profile also matches the clone names `Q306`, `Q481`, `Q485`, `Q009`, `Q244`, `Q451`, and `Q592`. It uses the Print Master/M120-class protocol, a 384-dot right-aligned raster, and a five-dot vertical registration offset. The offset preserves the bottom edge; on edge-to-edge designs the last ~0.6 mm may print into the label gap.

This firmware does not implement the usual `1A` status replies, so battery/paper/firmware/serial queries are skipped for M102. On Linux, Chrome may need the `--enable-features=WebBluetooth` flag or `chrome://flags/#experimental-web-platform-features` before Web Bluetooth is available.

### Print Density

The density slider controls how dark the print is (1 = light, 8 = dark). Some printers may not respond to this setting.

![Density adjusted](screenshots/05-print-settings/04-density-adjusted.png)

### Other Settings

- **Copies** - Number of copies to print
- **Feed After Print** - How much blank space to feed after the label

Click **Save** to apply your settings. They persist across sessions.

![Settings saved](screenshots/05-print-settings/05-settings-saved.png)

---

## Custom Printer Definitions

If your printer isn't in the built-in list, or if you need to tweak settings for your specific hardware, you can create custom printer definitions.

### Opening the Manager

In Print Settings, click **Manage Printers** to open the printer definitions manager.

![Printer definitions list](screenshots/06-custom-printers/01-printer-defs-list.png)

### Adding a New Printer

Click **Add New Printer** to open the editor form.

![New printer form](screenshots/06-custom-printers/02-new-printer-form.png)

Fill in the fields:

- **ID** - Unique identifier (lowercase, no spaces)
- **Display Name** - What appears in the dropdown
- **Group** - Dropdown group label
- **Protocol** - The print protocol your printer uses (M-series, M02, M04, M102, M110, D-series, P12/Tape, or TSPL)
- **Width (bytes)** - Print head width (each byte = 8 pixels = ~1mm at 203 DPI)
- **DPI** - 203 (standard) or 300 (high-res)
- **Alignment** - How the label is positioned on the print head
- **Auto-detect Patterns** - BLE device name prefixes for automatic recognition

![Filled form](screenshots/06-custom-printers/03-new-printer-filled.png)

After saving, your custom printer appears in the list with a **custom** badge and in all printer dropdowns.

![Custom in list](screenshots/06-custom-printers/04-custom-printer-in-list.png)

### Editing Built-in Printers

Click **Edit** on any built-in printer to override its settings. Modified built-ins show a **modified** badge.

![Editing built-in](screenshots/06-custom-printers/05-editing-builtin.png)

![Modified badge](screenshots/06-custom-printers/06-modified-builtin-in-list.png)

### Deleting and Resetting

- **Delete** - Removes custom printers you created
- **Reset** - Reverts a modified built-in printer back to its original settings

![After delete](screenshots/06-custom-printers/07-after-delete.png)

![After reset](screenshots/06-custom-printers/08-after-reset.png)

All custom and modified printer definitions are saved in your browser's localStorage and persist across sessions.

---

## Keyboard Shortcuts

On a Mac, use Cmd instead of Ctrl. Press **?** in the app to see this list.

| Shortcut | Action |
|----------|--------|
| Ctrl + Z | Undo |
| Ctrl + Shift + Z | Redo |
| Ctrl + C | Copy the selection |
| Ctrl + V | Paste an image from the clipboard, or the copied elements |
| Ctrl + D | Duplicate |
| Ctrl + G | Group |
| Ctrl + Shift + G | Ungroup |
| Delete or Backspace | Delete |
| Arrow keys | Move by 1 pixel |
| Shift + Arrow keys | Move by 10 pixels |
| Shift + Click | Add to the selection |
