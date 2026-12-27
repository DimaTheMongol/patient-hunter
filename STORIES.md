# Patient Hunter

[Painting journal](https://patient-hunter.space/) · [Issue tracker](https://github.com/DimaTheMongol/patient-hunter/issues)

## Available now

### Shared journal · P1

- Anyone can read saved entries, photos, model notes and paint stock.
- I can sign in once per device to edit the same journal on my iPhone and desktop.
- I can leave a private step draft with a photo on one device and finish it on another.
- I can see new saves when I return to the site or while the page is idle.
- An older editing session warns me before it can overwrite a newer save.
- I can restore any of the 20 most recent saved versions or download a copy with photos.

### Collection

- I start with an empty collection and create units of 1–50 models.
- I organise a unit by faction, army, tribe and tags.
- I can give individual models different affiliations and extra tags.
- I can combine filters with searches across names, stages, notes and tags.
- I can give models names, stories and nine milestones from on sprue to showcase-ready.
- I can work on one model, a subset or a whole unit.

### Painting

- I can log priming, basecoats, washes, highlights, varnish and basing in any order.
- Logging primer marks early-stage models as primed and keeps later milestones intact.
- I can add instructions one per line, skip an instruction or record an unplanned step.
- I can name separate component finishes per model and keep the finish used on completed steps.
- I can add steps for a character and return to the shared plan.
- I can log multiple parts or models together and keep each part’s paint list.
- I can dictate or type notes, attach a photo and leave a reminder.
- I can review the chronological history independently of the plan.
- I can undo the last save during the current session.

### Paints and supplies

- I can match paint names to approximate swatches using 481 reference entries.
- I can enter personal paints, tools and basing materials.
- I can import a paint list and review the difference from the stock already recorded.
- I can track a pot’s condition, last check and last use.
- I can confirm or add a pot as I log a step, or record a borrowed paint.
- I can search the rack, filter by availability and review supplies for planned steps.

### Using the site

- I can switch between Sa’cea, Hologram and Night watch per browser.
- I can prepare a GitHub bug report or suggestion on the site and submit it on GitHub.

## Approved backlog

| Priority | User story | First acceptance check |
| --- | --- | --- |
| P2 | I can import a miniature collection from a spreadsheet or pasted list. | Preview model counts, grouping and possible duplicates before confirming. |
| P2 | I can reuse a versioned recipe and name a variant for a character. | Insert extra steps, return to the common recipe and keep completed history unchanged. |
| P3 | I can use my iPhone camera to identify a paint pot. | Show a proposed match and let me confirm the pot and condition before changing stock. |

### P3 proposal

Read the barcode in the browser using [ZXing](https://github.com/zxing-js/browser). The current paint list has names and colours but lacks barcode mappings. Ask for the matching paint once per unfamiliar code and remember the link. For damaged or missing barcodes, try reading the printed name locally with [Tesseract.js](https://github.com/naptha/tesseract.js) and offer a shortlist. Distinguish a new pot from another scan of a pot already in the rack. Keep manual search available and require confirmation before updating inventory. This avoids a paid recognition service and keeps camera frames on the phone.
