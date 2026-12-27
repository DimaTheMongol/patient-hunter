# Lookup references

Snapshot reviewed 27 December 2026. These are optional index entries for a personal journal. They do not establish ownership, legal army composition, unit sizes or current store availability.

## Collections

[Army choices](../app/ranges.js) cover 70 entries across three games including legacy options. Some armies appear in multiple settings. The selectors use game, a broad grouping, army and optional sub-group. A grouping can be an alliance, a book or a legacy range. Tags are practical painting labels and can be edited. They are independent of the official rules.

- [Warhammer 40,000 armies](https://warhammer40000.com/the-armies/), [Imperial factions](https://www.warhammer-community.com/en-gb/articles/8nrrdlgr/new40k-download-new-imperial-faction-packs-today/), [Chaos factions](https://www.warhammer-community.com/en-gb/articles/2wzoc1fz/new40k-download-new-chaos-faction-packs-today/) and [T’au septs](https://www.warhammer-community.com/en-gb/articles/rAtnKFf8/earn-stellar-buffs-from-your-sept-or-create-your-own-with-codex-tau-empire/).
- [The Old World core factions](https://www.warhammer-community.com/en-gb/articles/jBFfWUGR/old-world-development-diary-the-main-factions-revealed/), [legacy armies](https://www.warhammer-community.com/en-gb/articles/eDwFGpw8/old-world-almanack-download-the-legacy-pdfs-here/) and [Grand Cathay](https://www.warhammer-community.com/en-gb/articles/rrielj4b/old-world-almanack-grand-cathay-on-the-tabletop/).
- [Age of Sigmar alliances and armies](https://ageofsigmar.com/explore-the-mortal-realms/) and [Helsmiths of Hashut](https://www.warhammer-community.com/en-gb/articles/avlkg8zv/helsmiths-of-hashut-round-table-forging-the-rules-of-ruination/).

## Barcode suggestions

The [product index](../app/products.js) contains product identifiers and short labels. Most pairs use public product name and EAN links in the [Philibert product sitemap](https://www.philibertnet.com/sitemaps/sitemap_1.xml). The kit subset focuses on Orks, T’au and Orc & Goblin Tribes. Selected earlier identifiers and packaging variants were checked against public retailer listings including [Nobz](https://www.wonderlandmodels.com/games-workshop-ork-nobz/), [Boyz](https://www.boardgamesdallas.com/products/w40k-ork-boyz), [Pathfinders](https://www.tritex-games.co.uk/product/tau-empire-pathfinder-team/), [Khorne Red](https://www.emodels.co.uk/citadel-12ml-khorne-red-21-04.html), [Fenrisian Grey](https://www.warlocks-warehouse.com/produkt/layer-fenrisian-grey-12ml/), [Abaddon Black](https://www.emodels.co.uk/citadel-12ml-abaddon-black-base-paint-21-25.html) and [Nuln Oil](https://fantasystronghold.de/?a=66477&lang=eng).

Retain separate names for products with the same colour in different ranges. Some paint codes have no swatch in the original 481-colour list. The plain grey marker is a fallback. Check the physical label and save corrections. Retain existing identifiers when adding a replacement packaging code. Run the barcode integrity tests before a release.

The [ZXing JavaScript library](https://github.com/zxing-js/library) is pinned in the lockfile. The browser loads the retail decoder on demand from the journal domain. Package builds include the Apache and MIT notices. Supported inputs are EAN-13, EAN-8 and UPC-A. No live retailer queries, OCR or paid recognition calls are used.
