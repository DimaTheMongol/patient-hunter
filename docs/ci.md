# Journal checks

The [checks workflow](../.github/workflows/checks.yml) runs on pull requests and pushes to main. Use **Actions → Journal checks → Run workflow** for a manual rerun. A newer run on the same ref cancels the previous one. Expand the failing step to see the command, assertion and source line.

Budget roughly 4–10 Linux runner minutes per run, including browser installation. This is a planning estimate. Each run uses one standard Ubuntu runner with a 20 minute timeout. Review actual durations in Actions. The checks need no paid API, live Worker or AI service.

## Run locally

Use a fresh checkout with Node.js 24, npm and desktop Google Chrome. Install the pinned dependencies, build the website and run the Node tests in that order. The tests check the packaged files.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
npx --no-install playwright install webkit
node tests/draft-recovery.js
node tests/pot-selection.js
for suite in history-browser supplies imports archive-browser pots unmatched label-reader continue design; do node "tests/$suite.js" || exit 1; done
```

On Linux use `npx --no-install playwright install --with-deps webkit` to include system dependencies. The first browser checks use intercepted requests with synthetic journals. They cover competing drafts, connection recovery and paint selection.

**The owner walkthrough replaces the test journal.** Check that port 8794 is unused. In one terminal start a separate local Worker with a new throwaway state directory. Use the fixture code exactly as written.

```sh
npx --no-install wrangler dev --local --local-protocol https --ip 127.0.0.1 --port 8794 --config hosting/cloudflare/wrangler.jsonc --var OWNER_CODE:local-fixture-only-1234567 --persist-to .wrangler/ci-fixture
```

Wait for the ready message, then run these checks in a second terminal from the same directory.

```sh
node tests/flow.js
node tests/navigation.js
```

The walkthrough uses iPhone WebKit emulation and desktop Chrome to exercise linked recipes, owner edits, scanning, backup restore and reader permissions. Navigation covers filters, layout and page history. Stop the Worker with Ctrl+C. Local screenshots go to the ignored `test-output/` folder unless `PH_QA` is set. Camera hardware and the iOS share sheet still need a physical device.

## Isolation

The workflow grants read access to repository contents, disables persisted checkout credentials and uses temporary Worker storage. It does not upload logs, screenshots or journal files as artifacts. Keep credentials, real journal exports and production URLs out of test fixtures. Production verification and deployment remain separate manual operations.
