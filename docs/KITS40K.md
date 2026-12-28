# Warhammer 40,000 suggestions

Patient Hunter adapts [40kdc core data](https://github.com/wn-mitch/40kdc-data/tree/3020ada1eab676da822502293880cc0828835bc8/data/core), © 2026 Alpaca Software and the 40kdc community contributors. The [data licence](https://github.com/wn-mitch/40kdc-data/blob/3020ada1eab676da822502293880cc0828835bc8/LICENSE-DATA) is [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Keep this credit and the generated file header when redistributing the suggestions.

Run `node tools/import-kits40k.js` from the project root with Node 22 or newer and internet access. The script reads the pinned public snapshot, then overwrites `app/kits40k.js` only after all downloads succeed. Review changes before updating the pinned commit or the list of supported base sizes.

The import keeps unit names, maps army names to the collection filters, separates five Space Marine chapters using explicit keywords, and retains a short list of inventory tags. It combines duplicate names within an army and formats supported diameters and oval dimensions in millimetres. Missing, conflicting, hull-based and unsupported dimensions leave the base suggestion blank. No rules text, statistics or artwork are included.

These community suggestions can include named variants and units sold together in one kit. Check the actual models when a box contains multiple sizes or the models have been rebased.
