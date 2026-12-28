# Read a paint label

**Paint rack → Bulk scan → Live camera** keeps reading barcodes. If the scanner finds an unknown one, it queues the digits and condition privately. Turn the same pot to centre its name and range. Tap **Read label** while those words are visible. For example, include both **Layer** and **Krieg Khaki**. Choose a suggestion, review the range and stock action, then confirm. A live batch resumes after saving. **Read label** stays beside **Done** and also appears next to each saved barcode. [Open Bulk scan](https://patient-hunter.space/paint-rack?scan=bulk) in a signed-in browser.

For a damaged or missing barcode, choose **Read label** without scanning digits. Take a close-up, choose a photo or paste text from [iPhone Live Text](https://support.apple.com/guide/iphone/use-live-text-iphcf0b71b0e/ios). The scanner can add a pot without a barcode. It cannot infer a retail barcode from a name.

## Privacy and performance

- The journal serves the pinned Tesseract.js engine, WebAssembly core, worker and English data itself. A photo read requests about 7 MB of assets before transport compression on first use. Ordinary matching, barcode reading and pasted text do not load those four files.
- Recognition runs in a local worker. The reader takes one cropped camera frame or downsizes a chosen image, clears the canvas after reading and terminates the worker. If no match is found, the same worker retries the frame with local contrast correction for light and dark lettering. No photo, raw text, AI tokens or paid recognition services are needed on the server. Saving publishes the confirmed product, condition and any linked barcode. The private unresolved queue is separate.
- Suggestions use manufacturer, product identifiers, name and range. A label can be ambiguous. Check the match before saving. Use **Search all paints** to correct it.
- Run the packaged scanner tests with `node tests/label-reader.js`. They use synthetic stock, a loopback server, browser request checks and real OCR. With the local Worker running as in [the test guide](ci.md), run `node tests/label-sample.js` for a separate diagnostic.

## Trial results and remaining device check

After the contrast retry still failed on a physical pot, a local test of the supplied camera screenshot reproduced the miss. The reader now finds individual lines from brightness changes in the centre of the guide and retries them separately. Militarum Green ranked first for five crops of that one screenshot in WebKit and Chrome. These are correlated samples from one preview, not five successful camera scans. No screenshot is included in the repository. The barcode is also mapped independently. Test recognition using **Read label** without scanning the barcode first.

On the development machine the WebKit and Chrome runs each included the correct paint among the first three suggestions on all 30 generated flat labels across five brands. Median recognition and ranking took about 0.56 and 0.46 seconds respectively. This excludes framing, network setup and review. The tests also used a simulated camera switching from an unknown EAN to **Layer / Krieg Khaki** and checked that no paint was added before confirmation.

The first iPhone field test produced unreadable text for Contrast Militarum Green. In a WebKit simulation with six degrees of text curvature and a bright reflection, the original reader matched zero of six images. The contrast retry matched five of six. This is a synthetic diagnostic. The revised reader still needs a physical retest. The proposed physical trial uses 30 pots on an iPhone, comparing manual entry, Live Text and the reader in rotating order. Track top-three accuracy, corrections, first download and median time from failed scan to confirmation. Targets are 27/30 correct, 20% faster than manual matching and zero unconfirmed additions. Leave the manual fallback in place.
