# Proposal for #19 · Reading paint labels

Try this only when a barcode fails. Keep the barcode scanner as the fast path. A repeated unknown code already opens **Match this pot**. First measure how quickly that works with manual search.

1. On a supported iPhone, use [Live Text](https://support.apple.com/guide/iphone/use-live-text-iphcf0b71b0e/ios) to copy the short product code or paint name into the match field. This baseline needs no additional website download. Safari cannot be assumed to expose the camera’s text recognition directly to a website.
2. In a trial build, compare that with a **Read label** action. Load a browser OCR engine only on demand, crop one still frame to a guide rectangle, and process it locally. Discard the image immediately. Measure the first download, processing time and repeat scans separately.
3. Rank exact manufacturer and SKU first, then normalized names and ranges. Show up to three swatches with names and codes. Keep manual search available. Record a barcode link or add a pot only after confirmation. A missing barcode cannot create a reusable barcode link.
4. Compare all methods on the same 30 pots across brands, including similar greys, shiny curved labels and damaged text. Rotate the method order. Record median seconds per pot from failed scan through confirmation, top-three accuracy, corrections, failed reads and first-load bytes. Confirm no image uploads and no paid API requests.

Proposed threshold for an in-page trial to ship: at least 27 of 30 matches in the top three, median time at least 20% faster than manual entry, and zero unconfirmed stock changes. Otherwise retain the existing manual flow. These are proposed targets, not measured results.
