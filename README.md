# rcvda-lottery

A WordPress plugin for the RCVDA family of sites. The `[rcvda_lottery]` shortcode renders the
**"30 Years of the National Lottery"** North East funding dashboard — every National Lottery
good-cause grant awarded to organisations across the North East, 1995–2026, by area, theme, funder
and year, in cash or real terms, as totals or per resident, with a Tees Valley lens.

Part of the RCVDA web platform (see `_Standards_Org/WEB-PLATFORM.md`). Chrome and dark mode are
inherited from the active `rcvda-base` skin; the plugin owns only the data colour scales.

## Data

The dashboard reads its grants aggregate live from the public open-data repo
[`rcvda/north-east-lottery-funding`](https://github.com/rcvda/north-east-lottery-funding) over the
jsDelivr CDN (`@main`), with the copy bundled at `assets/data/north-east-lottery.json` as an
automatic fallback. The dataset is a one-off historical export (DCMS National Lottery grants
database, export 26/08/2026), joined to ONS mid-year population estimates and HM Treasury GDP
deflators — it is not refreshed weekly; it changes only when the DCMS data is re-pulled. jsDelivr
caches a branch for up to ~12h; purge a file for an out-of-cycle refresh (see the data repo README).

## Shortcode

```
[rcvda_lottery]                                  the North East dashboard, live
[rcvda_lottery source="bundled"]                 self-contained from the bundled copy
[rcvda_lottery ref="v1.0.0"]                      pin live data to a git ref
[rcvda_lottery title="North East Lottery Funding"]  override the heading
[rcvda_lottery title="none"]                      suppress the masthead heading
```

## Build / release

`build/build.sh` refreshes the bundled data (from a sibling checkout of the data repo, else
jsDelivr) and repackages `dist/rcvda-lottery.zip` with the required single top-level `rcvda-lottery/`
folder (the zip-root rule — see `WEB-PLATFORM.md`). Pushing a `vX.Y.Z` tag runs
`.github/workflows/release.yml`, which builds the zip and publishes a GitHub Release with it as an
asset for Git Updater. Push tags one at a time (see `WEB-PLATFORM.md`).

## Authorship

Analysis and build: Peter Neal (ORCID [0009-0005-8101-5785](https://orcid.org/0009-0005-8101-5785)),
author; RCVDA, publisher.
