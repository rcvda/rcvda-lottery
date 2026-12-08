=== RCVDA Lottery ===
Contributors: RCVDA
Requires at least: 6.0
Tested up to: 6.6
Stable tag: 0.1.0
License: GPLv2 or later

"30 Years of the National Lottery" — a dashboard of every National Lottery good-cause grant awarded to organisations across the North East, 1995-2026.

== Description ==
Renders the North East's National Lottery funding via the [rcvda_lottery] shortcode: KPI tiles,
spend by theme, funder and local authority, a Tees-Valley-vs-NECA comparison, a stacked
funding-over-time chart, a concentration-over-time chart and a top-recipients table. Filters by area
(all North East / Tees Valley / North East MSA / a single authority), good-cause theme, funder and
year; values can be shown in cash or 2025-26 real terms, and as totals or per resident per year. Each
authority carries its own fixed DESIGN.md colour; the Tees-Valley-vs-the-rest panel uses the
combined-authority colours (TVCA navy vs North East MSA red).

Data is read live from the public open-data repo rcvda/north-east-lottery-funding over the jsDelivr
CDN, with a bundled copy inside the plugin as an automatic fallback. The dataset is a one-off
historical export (DCMS National Lottery grants database, all five Good Cause Areas), joined to ONS
mid-year population estimates and HM Treasury GDP deflators — not a weekly feed; it changes only when
the DCMS data is re-pulled.

Chrome (text, panels, borders, dark mode) is inherited from the active rcvda-base skin via its
--wp--preset--color--* tokens. Good-cause colours follow DESIGN.md; the Tees Valley highlight comes
from rcvda-core's --tv-navy token. No external JavaScript libraries are used.

== Shortcode ==
[rcvda_lottery]                       — the North East dashboard, live
[rcvda_lottery source="bundled"]      — self-contained from the bundled copy (no external request)
[rcvda_lottery ref="v1.0.0"]          — pin live data to a specific git ref
[rcvda_lottery title="30 Years of Lottery Funding in the North East"]  — override the heading
[rcvda_lottery title="none"]          — suppress the masthead heading (page already carries it)

== Changelog ==

= 0.1.0 =
Initial release. The "30 Years of the National Lottery" North East funding dashboard, re-housed from
the standalone intelligence tool into the family platform: a [rcvda_lottery] shortcode that inherits
rcvda-base chrome and dark mode, reads its data live from rcvda/north-east-lottery-funding over
jsDelivr (bundled fallback), uses the canonical DESIGN.md good-cause palette and the rcvda-core Tees
Valley colour token, and carries theme-aware tooltips.
