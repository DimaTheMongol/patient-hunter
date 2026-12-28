# Lookup references

## Public paint library

[Browse the catalogue and export JSON](https://patient-hunter.space/paint-rack?catalogue=1) or inspect [counts by manufacturer](paint-coverage.json). The export contains the full public reference even when filters are active. It excludes owner corrections, notes, photos and inventory. It includes the licence notices and preserves identifier strings with leading zeroes.

| Measure | Count |
| --- | ---: |
| Journal products | 26,548 |
| Brand labels | 60 |
| Distinct valid retail barcodes | 12,128 |
| Products with one or more barcodes | 10,758 |
| Colour samples | 20,031 |
| Marked colourless | 716 |
| Missing swatch, excluding colourless | 5,801 |
| Current in the source | 21,644 |
| Discontinued | 2,151 |
| Possibly discontinued | 975 |
| Status unknown | 1,778 |

### Reading a record

Each product has a stable journal name, brand, range and category. Optional fields distinguish the manufacturer code, other trade references, retail barcodes, paint type, finish and source. The source field credits the original catalogue or colour reference. WarHub supplies additional status, identifiers and release data. Colour samples approximate appearance. A null hex means no usable sample. Clear products carry a separate flag.

A product may span several package sizes or releases. Old and new releases can share one stock key, particularly Citadel and Warhammer. The most current source status wins for that key. Expand the product to see individual release records when available. Status is a snapshot, not a live availability check. A valid check digit does not guarantee a correct retailer listing. Missing codes remain missing. No values are extrapolated from neighbouring numbers.

### Build and update

The checked-in [browser data](../app/paint-library.js) is generated offline. Ordinary builds do not contact upstream services. The library reconciles all 54 [WarHub paint files](https://github.com/WarHub/warhub-catalog/tree/6a6a5b50e1d997e88209e8b1e63510a76274e62c/data/paints/brands) with the original journal keys, seven additional [Miniature Painter Pro](https://github.com/Arcturus5404/miniature-paints/tree/3dbce76eb67dc99f17b1970ceb386f8a2c816cb9/paints) ranges and [Paintdex](https://github.com/s10-steve/paintdex/tree/4fa7f165db4ed86e2c721e3d0951594df3546fe0/data/paints) supplements. Manufacturer codes and exact range/title matches take priority over colour resemblance. Distinct media sharing an identifier, such as Tamiya acrylic and enamel, remain separate. Out-of-scope colour standards such as RAL and Pantone are excluded.

1. Use Python 3 with PyYAML 6.0.3 and an empty working directory outside the checkout for the source files. Run `python tools/fetch-paints.py <directory>`. Revisions are pinned in that script.
2. Run `node tools/package.js --catalogue` to refresh the base. To update the original barcode crosswalk follow its separate instructions below before proceeding.
3. Run `node tools/build-library.js <directory>`, then `npm run build` and `npm test`. Review the counts, source licences, SKU conflicts, new releases and any changed keys before publishing. Test real pots in addition to browser fixtures.
4. Retain [WarHub](WARHUB-LICENSE.txt), [Miniature Painter Pro](PAINT-LICENSE.txt) and [Paintdex](PAINTDEX-LICENSE.txt) credits when redistributing.

This is a broad reference for physical paints and hobby materials. There is no evidence that all regional releases, dedicated artist ranges or historical manufacturers are represented.

Snapshot reviewed 27 December 2026. These are optional index entries for a personal journal. They do not establish ownership, legal army composition, unit sizes or current store availability.

## Collections

[Army choices](../app/ranges.js) cover 70 entries across three games including legacy options. Some armies appear in multiple settings. The selectors use game, a broad grouping, army and optional sub-group. A grouping can be an alliance, a book or a legacy range. Tags are practical painting labels and can be edited. They are independent of the official rules.

- [Warhammer 40,000 armies](https://warhammer40000.com/the-armies/), [Imperial factions](https://www.warhammer-community.com/en-gb/articles/8nrrdlgr/new40k-download-new-imperial-faction-packs-today/), [Chaos factions](https://www.warhammer-community.com/en-gb/articles/2wzoc1fz/new40k-download-new-chaos-faction-packs-today/) and [T’au septs](https://www.warhammer-community.com/en-gb/articles/rAtnKFf8/earn-stellar-buffs-from-your-sept-or-create-your-own-with-codex-tau-empire/).
- [The Old World core factions](https://www.warhammer-community.com/en-gb/articles/jBFfWUGR/old-world-development-diary-the-main-factions-revealed/), [legacy armies](https://www.warhammer-community.com/en-gb/articles/eDwFGpw8/old-world-almanack-download-the-legacy-pdfs-here/) and [Grand Cathay](https://www.warhammer-community.com/en-gb/articles/rrielj4b/old-world-almanack-grand-cathay-on-the-tabletop/).
- [Age of Sigmar alliances and armies](https://ageofsigmar.com/explore-the-mortal-realms/) and [Helsmiths of Hashut](https://www.warhammer-community.com/en-gb/articles/avlkg8zv/helsmiths-of-hashut-round-table-forging-the-rules-of-ruination/).

## Original barcode index before the wider library import

Both 5011921185504 ([Militarum Green, Contrast 18 ml](https://valhallahobby.com/shop/product/citadel-contrast-paint-militarum-green-18ml-2024/)) and 5011921262069 identify the same paint.

The generated section combines [WarHub's product records](https://github.com/WarHub/warhub-catalog/tree/6a6a5b50e1d997e88209e8b1e63510a76274e62c/data/catalog/products) and its [separate manufacturer paint rosters](https://github.com/WarHub/warhub-catalog/tree/6a6a5b50e1d997e88209e8b1e63510a76274e62c/data/paints/brands). Both use WarHub's MIT licence, embedded in the product index. The product pass accepts unique confirmed paint EANs with a valid check digit. Match Citadel by normalized title and range when present. Require both product code and title for other brands. Exclude sets, provisional product entries and ambiguous products. Saved owner corrections take priority. Scanning makes no retailer requests.

The roster pass reads historical and regional EANs from named releases, matching the range and title or a reviewed alias. It contributes 265 extra retail codes. The [legacy supplement](citadel-legacy.json) contributes 25 more, using [Barcodepedia's Citadel index](https://barcodepedia.com/brand/citadel) and the [later Mithril Silver reference](https://barcodepedia.com/product/5011921936007/citadel-colour-mithril-silver-12-ml). The catalogue's discontinued group keeps old pots separate from modern sprays or Contrast paints of the same name. No barcode is inferred from neighbouring numbers.

The combined index has 2,042 retail barcodes across brands, including 1,447 Games Workshop and Citadel codes for 542 paint names. The two rosters contain 1,044 release records and 1,420 distinct EANs. All 479 releases marked current in this snapshot have an EAN. Historical coverage remains incomplete. Of the journal's Citadel and Warhammer swatches, 99 lack a retail code, including 86 in discontinued groups. The search index includes 1,589 manufacturer numbers and 591 short codes. Short codes can be reused, so they are search terms only. [24 manufacturer numbers](citadel-unmatched-skus.json) without a matching journal product or retail barcode remain outside the scanner.

To regenerate from the linked revision, place these files together in a local folder.

- The root LICENSE and data/paints/LICENSE renamed to PAINTLICENSE.
- The games-workshop.9918995, games-workshop.9918996, games-workshop.5, vallejo, ak-interactive and ammo-mig YAML files from data/catalog/products.
- From data/paints/brands, save citadel-colour.yaml and warhammer-colour.yaml with the prefix `paints-brands-` on each filename.

After packaging run `node tools/paint-barcodes.js <folder>` and package again. Review the generated diff, coverage totals and any conflicts. Run `node --test tests/paint-barcodes.test.js` before deploying.

The [product index](../app/products.js) contains product identifiers and short labels. Most pairs use public product name and EAN links in the [Philibert product sitemap](https://www.philibertnet.com/sitemaps/sitemap_1.xml). The kit subset focuses on Orks, T’au and Orc & Goblin Tribes. Selected earlier identifiers and packaging variants were checked against public retailer listings including [Nobz](https://www.wonderlandmodels.com/games-workshop-ork-nobz/), [Boyz](https://www.boardgamesdallas.com/products/w40k-ork-boyz), [Pathfinders](https://www.tritex-games.co.uk/product/tau-empire-pathfinder-team/), [Khorne Red](https://www.emodels.co.uk/citadel-12ml-khorne-red-21-04.html), [Fenrisian Grey](https://www.warlocks-warehouse.com/produkt/layer-fenrisian-grey-12ml/), [Abaddon Black](https://www.emodels.co.uk/citadel-12ml-abaddon-black-base-paint-21-25.html) and [Nuln Oil](https://fantasystronghold.de/?a=66477&lang=eng).

Retain separate names for products with the same colour in different ranges. Some paint codes have no swatch in the original 481-colour list. The plain grey marker is a fallback. Check the physical label and save corrections. Retain existing identifiers when adding a replacement packaging code. Run the barcode integrity tests before a release.

The [ZXing JavaScript library](https://github.com/zxing-js/library) is pinned in the lockfile. The browser loads the retail decoder on demand from the journal domain. Package builds include the Apache and MIT notices. Supported inputs are EAN-13, EAN-8 and UPC-A. The separate label reader uses on-device OCR.

## Paint catalogue

The build uses [Miniature Painter Pro](https://github.com/Arcturus5404/miniature-paints/tree/3dbce76eb67dc99f17b1970ceb386f8a2c816cb9/paints) under the [MIT licence](PAINT-LICENSE.txt). The original Citadel identifiers stay unchanged. The additional snapshots are [Vallejo](Vallejo.md), [AK](AK.md), [AK Real Colors](AKRC.md) and [AMMO by MIG](Mig.md). The build combines duplicate range entries with the same brand and code, preserving the first swatch when values differ, including Vallejo Viking Grey 72.483. A name shared by different codes stays separate.

The [Vallejo primer chart](https://www.sunwardhobbies.ca/vallejo-primers-paint-chart/) lists size-specific codes. The search recognises the 73 and 74 prefixes alongside 70 for Surface Primer 600 through 613. They share one colour entry. Track each physical bottle as a separate pot.

The [supplemental pigment table](pigments.txt) adds 29 [Vallejo](https://acrylicosvallejo.com/wp-content/uploads/2025/10/Catalogo_2026-R02.pdf#page=132), 22 [AK](https://ak-interactive.com/product-category/paints/paints-pigments/) and 30 [AMMO by MIG](https://www.migjimenez.com/img/cms/PDF/A.MIG-8305-2024.pdf#page=35) entries. It records the source of each illustrative hex value. Railwaymates colour references cover 64 entries across [Vallejo](https://www.railwaymates.com/colors/vallejo-pigments--830), [AK](https://www.railwaymates.com/colors/ak-interactive--677) and [AMMO](https://www.railwaymates.com/colors/ammo-by-mig-jimenez--682). The other 17 use estimates based on the product descriptions and chart colours and are marked “est.” or “Estimated” in the journal. All colours are approximate and can vary with application, substrate and lighting.

## Warhammer supplement

The [supplement](tone-pro.json) adds 150 Tone Pro colours and two Tech Pro mediums. [Paintdex](https://github.com/s10-steve/paintdex/blob/main/data/paints/warhammer.json) supplies approximate swatches under its [MIT licence](PAINTDEX-LICENSE.txt). Hex represents a screen preview. Clear mediums use a neutral placeholder.

SKU and GW product IDs were matched against [Alara Games](https://www.alaragames.se/collections/warhammer-tone-pro) and [Torchlight](https://torchlightgh.com/collections/warhammer-tone-pro) retail records and GW trade filenames. The build matches the original index by name to keep saved records stable. It combines both EAN sets and the original medium barcodes for 304 distinct retail codes, rejecting duplicate IDs or invalid check digits. Personal scanner links take precedence. When the upstream catalogue adds these products, match them by SKU and retain the existing names.

Run `node tools/package.js` to regenerate the client catalogue from these files. The result includes 481 Citadel, 1,377 Vallejo, 1,246 AK, 465 AMMO by MIG and 152 Warhammer products. Reference products do not add stock or imply a known retail barcode.

## Unit suggestions

Old World names are adapted from [Old World Builder by nthiebes and contributors](https://github.com/nthiebes/old-world-builder/tree/4c08abfc67e0bff5a9e9f1258c35d591a151d2ae/public/games/the-old-world) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Run `node tools/import-old-world.js` to reproduce the pinned list. We take English names and character grouping from the main lists for the supported armies, remove within-army duplicates and omit rules and artwork. Verified base suggestions for [Goblin Wolf Chariots](https://www.newrecruit.eu/wiki/tow/warhammer-the-old-world/orc-and-goblin-tribes/a337-18b9-2a45-1270/goblin-wolf-chariot) and [Goblin Wolf Riders](https://tow.whfb.app/unit/goblin-wolf-rider-mob) are maintained separately.

See [40K source and adaptation notes](../docs/KITS40K.md). This is a community unit index. One boxed product may build several units. Retail barcode links remain separate. Explicit choices take priority over matching inventory bases, then community suggestions, then game defaults.
