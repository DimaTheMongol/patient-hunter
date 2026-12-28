# Patient Hunter

[v0.1 release notes](CHANGELOG.md)

[Open the journal](https://patient-hunter.space/) · [User stories and priorities](STORIES.md) · [GitHub issues](https://github.com/DimaTheMongol/patient-hunter/issues)

One shared painting journal lives on Cloudflare. Everyone can read saved models, stories, plans, photos and stock. The owner can edit, resume a private step draft and recover earlier versions. The journal starts empty. The paint reference list is separate from owned supplies. The website ignores old browser journals.

## Return to a view

[Home](https://patient-hunter.space/) shows your four latest published painting entries and recent photographs when available. Owners also see **New unit** and **Bulk scan**. A session logged across multiple models in one unit appears once. Select a photo or entry to read the full log. **Open recipe** takes you to the stage and models recorded in that entry and expands the relevant steps.

**Continue painting** shows up to three recently logged units with unfinished work. Each card opens the first pending step in painting order for the whole unit. Each segment represents a model eligible for that step, with skipped models counted separately. Units without a pending step stay off this list.

Bookmark [Workbench](https://patient-hunter.space/workbench), [Collection](https://patient-hunter.space/collection) or [Paint rack](https://patient-hunter.space/paint-rack). Each section has its own link. The address includes your selected unit, models and painting stage, or the collection view, searches, filters and collapsed rack groups for the current section. Check the visible search terms before sharing a link. Draft text, photos and sign-in details stay out of the address.

Use Back and Forward to revisit sections, model selections and stages. Changing a filter updates the current link in place. Refresh returns to the same view. Temporary dialogs such as the scanner close on refresh. An unfinished private step keeps its original models when you resume it.

## Find and repeat work

- **Home → Search history** searches published sessions across units by paint, component, scheme, title and notes. Open **Where used** from a pot to filter by that exact paint. Search terms appear in the address. Archived logs remain readable.
- **Workbench → Project supplies** checks remaining work. **Another pack** includes completed coats too. Check uncertain stock separately from the shopping list. This checks whether a paint is available, not the volume required.
- **Workbench → Recipe versions** lets you insert a one-off or named variation before returning to shared instructions. Choose **New revision** to keep the original. Pin a unit to pause shared updates, then review before resuming.
- **Collection → Import units** accepts CSV or pasted spreadsheet data. Download the template, check suggested groups, bases, recipe links and duplicates, and select the rows to save together. Up to 500 rows, 50 models per row and 1 MB per file, subject to journal capacity.
- **Edit unit → Archive** requires the displayed confirmation phrase. Archived units stay readable under **Collection → Archived units**. They leave active totals and stop sharing recipe changes. Only eligible mistakes without history can be removed from there, with a second typed confirmation.
- **Paint rack → Correct pot** lets you review a duplicate or wrong identification, then remove or reassign just that pot. Changing a future barcode match is optional. Historical recipes stay intact.
- **Import backup** checks model milestones and photo availability before showing the replacement preview. Resolve any reported unit or model errors before proceeding.

## First session

1. Open **Sign in** and paste your private owner code. Do this once in each browser. The cookie lasts up to 180 days unless you sign out, clear browser data or rotate the code. Anyone with the code can edit. Store it in a password manager and keep it out of screenshots, notes and issues.
2. Choose **New unit → Scan box barcode** or type a few letters in **Unit name** and tap a suggestion. Check the count, which defaults to one. Picking an army fills in game and faction. Choose a tribe, clan or sept if applicable. Tap tags to add or remove them, or use **All tags**. Each model inherits unit details. Use the pencil in **Collection → Model list** for individual overrides. Filter or search by name, game, notes, stage or #tag.
3. Select the models you are working on. In **Priming**, choose **Log step**. Enter paints, method, coverage and a photo. Check the suggested supplies and leave a reminder. Choose **Save** to finish or **Save & next** to continue on the same models with the next applicable coat or a fresh entry for this part. Photos do not carry over.
4. Switch freely between priming, basecoats, washes, highlights, varnish and basing. **Log step** creates a new entry in the current stage and keeps pending instructions open. **Plan steps** lists work for later. Tap **Log** beside a specific instruction to complete it. **Log together** covers multiple parts. **History** shows the most recent work first.
5. To pause, wait for **Private draft saved**. Choose **Resume draft** to continue on either device. Finish or discard this draft before switching models. Open idle pages check for changes every 30 seconds and on return.
6. Choose **Paint rack → Check a list** to paste or import paint names and quantities. Only the missing quantities are proposed. Confirm physical condition while logging a step using **Add my pot** or an existing pot. **Log only / borrowed** leaves stock unchanged.

The header colour control switches between Sa’cea, Hologram, Night watch and Mooncap Hollow. This preference stays in the browser. Journal changes need a connection.

## Recover an unsaved step

After a failed save, keep this tab open and choose **Review unsaved draft**. Compare the local and website versions and copy any details you need before choosing which to keep. **Keep this tab** replaces the website draft. **Keep website** discards the unsaved local version. If another device saves again during review, compare again. Recovery across a reload needs browser session storage and an active owner session. Closing the tab or signing out can remove the temporary copy.

## Correct a recipe

In **Log together**, use each paint’s **Used on** checkboxes to specify its parts. A new colour starts shared. Leave all parts checked for a common wash, or choose only the shirt for a red basecoat. Editing the session lets you correct assignments while preserving its date and stock history.

For a whole-model step, leave **Specific part** closed. For a detail such as a saddle, open it and choose a model part or add one. The picker reuses parts from saved steps and component schemes.

Consecutive steps for the same component share a panel with a line joining their numbers. **Expand all** opens every step in the current stage. **Collapse all** closes them. The step shows completed and pending counts for applicable models, with skips listed separately. **View** opens the model and log details. Pending schemes keep their **Log** action.

Expand a step and choose **Rename step** to change its title for all schemes and linked units that share that step. Check the model and unit counts before saving. You can also reach this action through **Edit schemes**. Renaming preserves the component, scheme assignments, paints, completion and original logs.

To remove a planned, completed or skipped step, select the intended models, tap the step title and choose **Delete whole step**. Review the scope before confirming. Other models, paint stock and milestones stay unchanged. Shared photos remain available while another step references them. Use **Undo** before your next change or restore a previous version in Settings.

Read each stage from top to bottom. Every step keeps a visible position alongside its status. Choose **View**, select **View / edit** if the step has multiple entries, then choose **Edit log**, or use **History → Edit log**. Check the number of affected models before saving. An edit changes the original shared entry for those models, even if you are viewing only one of them. It preserves the original timestamp and leaves stock untouched. For a planned instruction, choose **View**, open the pending group if necessary and select **Edit planned step**.

Choose the models, open the stage and tap **Reorder**. Use the arrows to move completed or planned instructions, then choose **Save order**. The numbering updates automatically. **History** shows the newest entries first with their current recipe positions. Finish or discard an open draft before starting a separate edit.

## Track an army

Open **Stage colour key** above the roster totals to see all 15 colours in order. The same key is available in **Model list**.

Opening a filtered unit or a row split by army takes only its matching models to the Workbench. Use **Open whole unit** to include the other models.

Open **Collection → Formations**. Both Collection views group matching models by game, then by army with its faction alongside. Tap a game or army heading to fold that section, or use **Collapse all**. The address remembers folded sections, expanded formations and filters. A model with its own game or army appears under that classification and counts only once.

Tap a compact unit row to expand its full formation and editing controls. Each numbered base represents one model in **Model list**. The most advanced inventory milestones appear in front, at the top. Models at the same milestone keep their inventory order. A model keeps its number, name, notes and painting history as it moves. Tap a base or a rank to inspect it or open the selection on the **Workbench**.

Each grid square represents 5 × 5 mm. A 25 × 50 mm cavalry base spans 5 × 10 squares. Adjacent bases have one square of space between them in both directions. Each faction or army bar has one segment per unit sized by the number of matching models. The colours show how many models are at each stage. Tap the segment or name to jump to the formation. Select a base, rank or all visible models and choose **Set stage** to record an inventory milestone. **Next planned** counts the first applicable pending step on each model.

The formation and army totals count **Painted**, **Based**, **Game-ready** and **Showcase-ready** as complete. Each model contributes once. Logging prep and painting work advances early milestones. Models marked **Painting** display their furthest logged painting stage. Set later milestones on selected models or in **Model list**. The formation has no separate completion setting. Filters by faction, army, tribe, game or tag dim excluded models and leave them out of counts and rank selections.

Choose **Edit formation** or **New unit → Formation**. Enter **Ranks** to distribute the models evenly, or **Models per rank** to fill the front ranks first. Choose **Adjust individual widths** for an uneven formation. Widths must add up to the number of models in the unit. Changing ranks only changes the layout. **Base size & shape** overrides automatic sizing. When the same product in the same game has one known base size, automatic sizing uses it. Otherwise it uses the game default.

Use **Edit unit** in the workbench or collection to set a product name, optional in-game / lore name and base size. Search works with either name. The unit picker also shows model counts.

Change **Models** to resize a unit from 1 to 50 models. Increasing the count adds unpainted models with the shared instructions. Reducing it lets you choose exactly which models leave. Compare their formation numbers, names, schemes and progress, then review the selection before confirming. The back ranks adjust automatically.

- **Move to a new unit** splits off the selected models under a new in-game name with the same product and army. Moving to an existing unit adds them to its formation. Both options keep individual painting history, notes, photos and character status. A log shared across the split becomes independently editable in each unit.
- **Delete from collection** reduces the total inventory. Unique work on deleted models leaves the journal. Use **Undo** immediately after saving to reverse the change.

Select one base in **Collection → Formations**, choose **Edit model** and tick **Character**. For an entire unit use **Edit unit → Character unit**. Optionally choose **Warlord**, **Commander**, **Battle standard bearer** or **Add a type**. **Mage / Shaman** is available only for **The Old World**, including models that inherit their unit’s game. Gold stars and teal role badges sit together at the top right of the base. Search for `#character` to find them.

**Collection → Model list** shows the first two assigned component schemes beside each model. Use the pencil or **Edit model** to review all components with saved schemes. Expand **Logged** to see the steps and paints recorded for that model. Choosing a different scheme updates pending steps when you save. To correct a previous label, check **Relabel this step** on each affected entry. Other models, paint records and photos stay unchanged.

In **Organisation**, **From unit** identifies inherited game, army, faction and tribe values. The **Tags** section separates inherited tags, model tags and suggestions. Edit the unit to change a shared tag. Use the plus or remove buttons to change the model’s own tags.

Use **Edit model → Special role** for a unit commander, champion, musician, banner bearer, special weapon or special model. Choose **Add a role** to enter a custom name. Roles in use are available across the collection. The formation shows a mint badge and a key below the bases. A character can have a special role and keep its gold star. Search for `#special` or a role such as `#musician`. Choose **No special role** to clear just the role.

**Shared recipe** appears when product, game, faction, army, tribe and tags match. Capitalisation, tag order, lore names, counts and base sizes do not affect the match. Matching units share their scheme library and new whole-unit steps in both directions. Assign the relevant schemes locally and open a pending step to reuse the recipe. Save only after painting. Changing the match fields stops future sharing with the previous group. Existing steps stay in the journal. Deleting a whole step applies to the selected models in the current unit.

## Choose colours and tools

**Log step → Add paint** searches your rack and the full catalogue together. **My rack** lists matching colours you have on hand, including scanned pots that still need checking. **Catalogue** shows the remaining matches below. Each colour appears once. The brand and product filters apply to both groups.

Paints marked **In step** are already included. When only one pot is on hand, picking the colour selects that pot. You can also choose a catalogue paint or enter a custom name. In the step, choose **Add my pot** to add it to stock when you save or leave **Log only / borrowed** to record just the recipe.

**Paint rack → Add paint** opens the full catalogue directly. Search by brand, name, product number or hex value. Filter for primers or pigments. A product code in a note can also add the corresponding paint. Try `74.602` for Vallejo Black Surface Primer, `AK042` for European Earth or `A.MIG-3002` for Light Dust. Verify the suggested product, especially when two paints have similar names. A barcode can be linked after checking the label on the first scan.

Choose a tool for each paint while logging or editing a step. **Airbrush** reveals pressure in PSI and nozzle size in millimetres. Enter decimals with a dot or comma. **Paintbrush** lets you choose a brush type, including round and flat drybrushes, weathering and stippling brushes. Set the size separately, such as `Medium`, `00` or `3/0`. Both tools let you select consistency from very thin to viscous and describe the mix, such as “3 drops paint, 1 drop thinner”. All settings are optional. Switching between these tools preserves consistency and mix and clears the previous tool’s specific settings. Tap a selected tool again to clear it. **More** includes spray can, sponge and other.

Tool settings follow the paint through drafts, history and exports. **Component schemes** identify a variation for a specific part, such as grey fur. Use **Varnish** for the protective coat and its sheen.

## Assign colour variations

Open **Component schemes → Manage components**. The highlighted heading names the component. Its colour schemes are listed underneath. Use the pencil or bin on the heading for the whole component, or the controls beside a scheme for that option alone. Choose **Compact** or **Roomy** spacing for both the manager and workbench. Each browser remembers its own preference.

Removing a part clears its schemes and assignments across this unit. Its pending instructions become whole-model steps. Completed entries keep their original labels. Use **Undo** before the next save to reverse a change.

Use **Component schemes → Add** to save a named option for a part in this unit. For example, choose **Fur**, enter **Orange wolf** and save. Repeat for grey and white. Saving an option leaves assignments untouched. Expand the component, tap an option, check the models that should use it, then choose **Save assignments**. A model uses one scheme per part. Changing that choice updates pending instructions and preserves completed work. Counts refer to the models selected on the workbench.

Expand a numbered step to log each scheme separately. Each has its own paints, tool settings, notes, photo and progress. For a new **Log step**, choose **Specific part** and select the scheme you painted. Other schemes stay pending under the same number. Choose **All schemes · same recipe** for a shared coat. To change just one scheme later, open its **View → Edit log**. Editing a shared event from **View history** updates the original group.

Open **Component schemes → Fur → View recipes** to read each fur colour’s steps together in painting order. Expand or collapse individual schemes. Step numbers match the workbench, so an excluded step can leave a gap. A linked unit’s extra recipes are labelled **Shared recipe**. Select one model on the workbench to see only its own schemes.

For two fur basecoats with a single-coat exception, expand **Bottom Coat → Add Fur step**, enter **Top Coat**, uncheck **White** and save. Each included scheme can log its own paint. White needs no skip. **Edit schemes** changes the rule across matching units while retaining completed logs. New schemes are included by default. For a restricted step, unassigned models wait for a scheme. If no selected models need the step, its rule is accessible under **Plan steps**.

Each scheme has one recipe per component and shared step across matching units. The earliest completed, unskipped log supplies the paints, application settings and instructions for **Log remaining**, even when viewing a pending model alone. Photos, dates, reminders and progress stay with each session. Select **View** to review or correct individual sessions. Editing the original instructions updates the suggested recipe. Removing that log makes the next earliest completion the reference.

For a mistaken log, expand the step and choose **View**, then **View / edit** if the step contains several sessions. **Correct log to …** matches a historical label to the current model assignment. **Move to another scheme** transfers the log to pending models of that scheme in the selection. **Delete only this log** returns the selected entry to pending. None of these changes other steps or reverses stock checks. Use **Undo** immediately after a correction if needed.

## Review stage supplies

Open a stage on the workbench. **Used** lists paints actually logged on the selected models. **Planned** lists additional paints from pending instructions. A shared paint appears once. Tap a paint to check its pots. **Ready** means a usable pot is available. **Low** warns that only low stock remains. **Check** indicates unverified stock and **Missing** means the recorded pots are unavailable. Logging a borrowed paint keeps stock unchanged.

## Find and count paint

The rack groups paints by type. Combine colour family, maker, type and stock filters with a text search. Games Workshop includes Citadel and Warhammer. Colour families are estimates from the catalogue swatches. Paints without swatches appear under Unclassified. Tap a type heading to collapse it or **Clear** to reset the filters.

Use **Sort** to order the tiles within every paint type. **Colour wheel** groups nearby hues, then runs from dark to light within each group. Neutrals follow the colours. You can also sort by lightness in either direction, displayed name or numeric hex code. Clear mediums and missing swatches come last in colour-based sorts. Clearing filters keeps your chosen order, which is included in the rack link.

Each tile shows a swatch, pot count and stock summary. Tap a tile for the full product name, detailed warnings, individual levels and optional public labels such as “Desk” and “Spare”. Use **Add more** for extra pots with a shared starting condition. New pots, spares and older “Open” entries start at **Check level**. Logging an unchecked pot keeps it there until you specify the level. Each pot keeps separate check and use dates. When several pots are in use, choose one during logging to update its level.

Use **Restock** to find colours running low or needing replacement. A usable spare keeps a colour off that list. **Dried out** still flags a possible recovery even when another pot is ready. Filter by **Empty** or **Dried out** to find individual problem pots across the rack.

## Save a clan or other choice

Choose **New unit → Army → Orks → Clan → Add new clan**. Enter a name and tap **Save clan**. It is selected in the current form and saved immediately in the public journal, even if you close the form without creating the unit. On the next Ork unit, tap a name under **Saved clans** or open **Clan** for the full list. Select the army first so your choices stay with that army.

The same controls work for tribes, septs, chapters and other army groups. You can also save games, factions, armies and tags. Matching ignores capitalisation, punctuation and spacing. Saved choices sync with the rest of the journal and are included in backups.

## Read a paint label

Choose **Paint rack → Scan → Live camera**. If the barcode is unknown, turn the pot so the **name and range** are both inside the frame. Tap **Read label**, choose one of the suggestions, verify the range and confirm. Scanning resumes after a live batch match. To skip a pot, simply show the next barcode. Use **Read label** without a barcode for a damaged or missing code.

The first photo read loads about 7 MB of local recognition software and English data from Patient Hunter. Barcode scans and pasted text do not require that download. The label photo and recognized text stay on the device. Only confirmed paint choices and actual barcode links are saved to the journal. Unknown barcode digits and the selected condition can be queued privately even before identification. See [label reading and test limits](docs/label-reading.md).

## Scan a shelf

For a bag of paints, choose **Paint rack → Scan**. Pick a condition once or leave **Check level** for a quick count. Tap **Live camera**, hold up one barcode at a time and wait for the result before moving on. Each recognised paint new to the rack saves immediately. Tap **+1 pot** for another physical pot of a colour already recorded. **Undo last** removes the last addition in this batch.

Unknown codes and their original pot condition stay in a private queue across devices. Rescan and tap **Match this pot** or open **Match unknown barcodes**. Correct the suggestion, save to learn a match, or dismiss the code. No photos are uploaded by the scanner. This queue is separate from journal exports. Each save needs a connection.

For one item, choose **Paint rack → Add paint → Look up barcode** or use **Scan** in a step. Choose **Live camera**, **Take or choose photo** or enter the digits. Keep the vertical bars facing you with a little blank space on both ends. For a curved pot, hold it at the camera’s focusing distance in soft light.

- The first scan suggests a product. Check the label, use **Change** if needed and confirm condition. For an unknown barcode, search for a colour or enter a custom name. Saving links it to future scans across devices.
- Two pots of the same product usually share a barcode. Pick an existing pot or choose **Add another pot**. **Save & scan next** continues through the shelf.
- In a painting step, **Use in step** lets you review stock before publishing the step. The match is remembered on save.
- For a new kit, barcode and name suggestions fill in editable details. **Unlink** removes a mistaken box code before you save. Recent group shortcuts reuse prior choices. Pickers let you search, find similar spellings and explicitly add a new name.

The [reference tables](reference/PRODUCTS.md) provide a starting set of 477 paint and 69 kit codes. Product references never populate the journal by themselves. Barcode images are decoded in the browser with a self-hosted ZXing build. The scanner sends no camera images to the site or an AI service. Saved matches are part of the public journal. The separate **Add photo** option publishes a painting photo when the step is saved.

## Recovery

**Settings & backup → Restore an earlier version** shows the last 20 saved versions. Review counts before confirming. A restore replaces the journal for everyone and creates a restore point for the state it replaced. Draft changes do not consume restore points.

Use **Export backup** for a separate long-term copy of published records, plans, stock and photos. Use **Import backup** to restore a Patient Hunter v2 JSON export. Finish or discard a draft first. Keep original photos elsewhere. A step accepts one input image up to 18 MB and saves a compressed JPEG up to 1,600 pixels on its longest side. Exports contain these compressed copies.

The Worker uses a single SQLite-backed Durable Object. The journal allows 8 MB of serialized records with an owner warning at 80%. Compressed photos are stored separately at up to 1.2 MB each. Exporting a backup does not free space.

At 256,000 bytes the client starts referencing unchanged units and pots by ID. The server still reconstructs and validates the full journal. Above 1 MB, SQLite stores a version in multiple rows. Retain a Worker that understands this format when rolling back the frontend. Check [storage limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) when planning capacity.

## Feedback

Choose **Report an issue**. Anyone can read published issues in the public GitHub repository. Leave out owner codes, passwords and personal details. Select a bug or suggestion, check the area and enter details. **Review on GitHub** opens a prefilled issue. Sign in there, review the text and choose **Create** to make it public. Only the form fields go into the link. They can appear in browser history. The issue draft stays in the tab until cleared. Journal data and photos are never attached automatically.

## Development

See [automated checks](docs/ci.md), [kit reference sources](reference/PRODUCTS.md) and [40K credits](docs/KITS40K.md).

Follow the [interface guide](docs/design.md) for typography, controls and layout. Run `node tests/design.js` to check all four themes in mobile WebKit and desktop Chrome.

Use Node.js 22.13 or later with node:sqlite. Install the pinned packages with `npm ci --ignore-scripts`. Run `node tools/package.js` followed by `node --test tests/*.test.js`. The package step builds the ZXing scanner and packages 37 files to `output/patient-hunter.space`. The old standalone file links to the hosted journal.

Run this fixture locally with Wrangler 4, Playwright, WebKit and Chrome. The example code below works only in the isolated local test instance. Never use it as a production credential.

```sh
npx wrangler@4 dev --local --local-protocol https --ip 127.0.0.1 --port 8794 --config hosting/cloudflare/wrangler.jsonc --var OWNER_CODE:local-fixture-only-1234567
```

In a second shell, run `node tests/flow.js`. It replaces the local fixture data. Run `node tests/draft-recovery.js` for interrupted saves and conflicts. Run `node tests/navigation.js` for direct links, history and a simulated 72-colour rack. Run `node tests/preview.js` for phone and desktop theme checks. Use `node tests/comparison.js` afterwards for a phone comparison. The optional PH_QA environment variable chooses the test output directory. Simulated iPhone WebKit covers the page flow. Physical camera capture, dictation and the iOS share sheet require real hardware.

## Production

The [Worker configuration](hosting/cloudflare/wrangler.jsonc) publishes only to `patient-hunter.space` and disables provider URLs and previews. Serve assets and the journal API together. Keep the existing JOURNAL binding, SQLite migration history and OWNER_CODE secret across updates. Set or rotate OWNER_CODE using Cloudflare secret management. A change invalidates previous sign-in cookies. Never place credentials or journal exports in Git or the assets directory.

Pushing code does not deploy it. After testing, check `npx wrangler@4 deploy --config hosting/cloudflare/wrangler.jsonc --dry-run`. Deploy an approved release with the same command without the dry-run flag. Verify the HTTPS redirect and asset contents with `node tests/live.js`. The optional `--authoritative` mode also checks nameservers and mail policy.

## Credits

[Miniature Painter Pro](https://github.com/Arcturus5404/miniature-paints) supplies 3,488 distinct entries across four brands under the [MIT licence](reference/PAINT-LICENSE.txt). The [source notes](reference/PRODUCTS.md) cover 81 additional pigments, 150 Tone Pro colours and two Tech Pro mediums. Filter by **Warhammer** and search for a numbered shade, SKU, GW ID or barcode. For example, Dataslate Grey 2 uses SKU `20-102`, GW ID `99189961257` and approximate swatch `#3E3D35`. [Oxanium](https://fontsource.org/fonts/oxanium) is distributed under the [SIL Open Font License](app/Oxanium-OFL.txt).
