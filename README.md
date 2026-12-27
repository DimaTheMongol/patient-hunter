# Patient Hunter | Painting journal

[What works and what’s next](STORIES.md) · [Issue tracker](https://github.com/DimaTheMongol/patient-hunter/issues)

Open [Patient Hunter](https://patient-hunter.space/) or run `node tools/package.js` to generate the local copy at `output/Patient Hunter.html`. Each browser and site address keeps its own journal, photos and paint rack. Use **Export backup** and **Restore** to move records between the local copy, the website and another device. Official reference photos need an internet connection.

## Report an issue

From the footer or **Settings & backup**, choose **Report an issue**. Select a bug or suggestion, enter a title and details, check the area, then choose **Review on GitHub**. Sign in with repository access and choose **Create**. Use the issue number when requesting a fix.

The form sends its fields to GitHub in the link, which may appear in browser history. Keep credentials and private notes out of reports. The form never attaches journal data. **Clear draft** removes the copy in this tab.

## Compare displays

Choose the coloured circle in the header, or **Settings → Display theme**. Sa’cea is the default. The choice is remembered in this browser and applies to both journals. It does not write a step, change a swatch or alter a backup.

- **Sa’cea** uses Fenrisian blue, cool tactical markings and orange controls.
- **Hologram** uses pale grey glass, blue lettering and translucent panels.
- **Night watch** uses cyan markings on a near-black display.

## A first session on the iPhone

1. In **Sample journal**, pick one of the six Goblin Wolf Riders by fur colour. Swipe the colour row for more riders. To change a finish, use the menu beside the paint or the **Finishes** panel.
2. In **Basecoats**, tap **Log** on any row. Take or choose a photo and type or dictate your notes. Check the paint and pot, enter a reminder for next time, then tap **Save & next**. The last photo for your selection replaces the small reference image.
3. Go straight to **Washes**. Choose **Log together**, check the shirt and boots, then review Agrax Earthshade. Saving once completes both washes and adds one event to **History**. Return to any unfinished basecoat when you like.
4. **Highlights**, **Varnish** and **Basing** work independently. Record ground texture, flock, grass, tufts and rim colour separately. Replace any suggested material with the product you used. For an unplanned action, use **Separate note**. Tap a step title to see details or skip it.
5. **History** shows the latest session first. The five pass tabs keep the recipe in its planned order. Choose one model to see just its own work. If you close the browser mid-entry, look for **Resume draft** on return.
6. For a character, open **Da Bridge Boyz**, select all models and choose **Highlights → Add steps → Mog Rivetjaw only → Use two example highlights**. Insert the two instructions and complete them. Mog rejoins the shared skin highlights.

## Start your collection

Choose **Sample journal → My journal → New unit**. Select a starting recipe or a blank unit. Use the model pencil for its name, milestone and notes. Under **Paint rack → Check a list**, try one line per paint with an optional quantity, such as “Khorne Red,2”. Review the proposed changes against your physical stock. Repeating the list proposes just the difference.

When logging a step, review the suggested paint, range and pot. **Log only / borrowed** leaves the rack alone. Choose **Add my pot** for a new pot or update an existing pot’s condition in the same form. Saving can be undone during the current session until you make another change.

## Move your journal or back it up

**Keep a backup after each session.** The standalone file, the hosted URL, the custom address, other browsers and other devices use separate storage. Clearing browser data can remove your journal. There is no automatic sync. Save original photos separately. Each entry accepts one photo up to 18 MB.

1. Finish any draft. Open the correct journal in the original browser, use the settings button at the top right and choose **Export backup**. Save the JSON file somewhere you can find later. It contains your plain-text notes, stock and photos.
2. At the destination, choose the same journal, then **Settings & backup → Restore** and choose the file. Restore replaces the destination journal. Back up any existing entries there first.
3. Check a photo, a paint and the latest history entry. Earlier units retain their own saved steps. To use the expanded template, create a new unit or add steps to the existing one.

## Hosting and testing

The [Cloudflare configuration](hosting/cloudflare/wrangler.jsonc) targets only `patient-hunter.space`. Keep public provider URLs and version previews disabled. Keep development local. The repository contains the app and its example recipes. Real journal entries stay in the browser.

Use Node.js 22 or later. Run `node tools/package.js`, then `node --test tests/*.test.js`. Use `node tests/live.js` to compare the deployed site to a local build. Pushing a commit does not deploy it.

The sample flows were tested on Chrome and iPhone-sized WebKit. The camera, dictation and file sharing still need a trial on a physical iPhone.

## Maintenance

- Run `node tools/package.js` to rebuild both the standalone HTML and the web source in `output/patient-hunter.space`. Run `./tools/pack-website.ps1` from PowerShell to refresh and verify the local ZIP. The previous Site checkout is an archive and must not be published.
- Run `node --test tests/core.test.js` for logic tests. The browser checks in `tests/flow.js` use Playwright, its WebKit build and local Chrome. Run `node tests/flow.js` with Playwright available. Optional `PH_QA` selects the directory for test downloads and screenshots. `tests/preview.js` captures the workbench and the theme picker. Run `node tests/comparison.js` after it for the phone comparison.
- [Miniature Painter Pro’s Citadel list](https://github.com/Arcturus5404/miniature-paints/blob/main/paints/Citadel_Colour.md) provides 481 entries including variants and discontinued products. Colours are approximate. See [the MIT licence](reference/PAINT-LICENSE.txt) and the offline credits in Settings.
- Miniature references link directly to official Warhammer Community material for [Goblin Wolf Riders](https://www.warhammer-community.com/en-gb/articles/jS3BGagu/saturday-pre-orders-darkoath-ravening-hordes-and-forces-of-fantasy/) and [Ork Nobz](https://www.warhammer-community.com/en-gb/articles/ovhxxpnh/revealed-new-ork-nobz-and-warbikes-are-coming/). They can change or become unavailable. The design uses [Oxanium](https://fontsource.org/fonts/oxanium) under the [SIL Open Font License](app/Oxanium-OFL.txt). The earlier generated illustration is excluded from both builds.

