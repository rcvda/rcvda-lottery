<?php
/**
 * Plugin Name:       RCVDA Lottery
 * Description:       "30 Years of the National Lottery" funding dashboard. Renders every National Lottery good-cause grant awarded to organisations across the North East, 1995-2026 — by area, theme, funder and year, in cash or real terms, as totals or per resident, with a Tees Valley lens — via the [rcvda_lottery] shortcode. Data is read live from the public open-data repo over the jsDelivr CDN, with automatic fallback to a bundled copy. Data lives in rcvda/north-east-lottery-funding.
 * Version:           0.1.0
 * Author:            RCVDA
 * License:           GPL-2.0-or-later
 * Text Domain:       rcvda-lottery
 * Update URI:        https://github.com/rcvda/rcvda-lottery
 * Primary Branch:    main
 * Release Asset:     true
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

define( 'RCVDA_LOTTERY_VER', '0.1.0' );
define( 'RCVDA_LOTTERY_URL', plugin_dir_url( __FILE__ ) );
define( 'RCVDA_LOTTERY_DIR', plugin_dir_path( __FILE__ ) );

/**
 * Default git ref (branch or release tag) used to build the live jsDelivr URLs.
 *
 * The lottery dataset is a one-off historical export (DCMS National Lottery
 * grants database), not a weekly feed, so it sits on `main` and only changes
 * when the DCMS data is re-pulled. jsDelivr caches a branch for up to ~12h;
 * purge the file (see README) when an out-of-cycle refresh must go live now.
 * Override per-dashboard with the `ref` shortcode attribute, or globally with
 * the `rcvda_lottery_ref` filter.
 */
function rcvda_lottery_default_ref() {
	return apply_filters( 'rcvda_lottery_ref', 'main' );
}

/**
 * Registry of datasets this dashboard can render, keyed by a short slug.
 *
 * Each entry names a PUBLIC GitHub repo and the path, within it, to the grants
 * aggregate JSON. Add more datasets (e.g. a single-authority or England edition)
 * with the `rcvda_lottery_datasets` filter — no change to this file needed.
 */
function rcvda_lottery_datasets() {
	$datasets = array(
		'north-east' => array(
			'repo'  => 'rcvda/north-east-lottery-funding',
			'path'  => 'data/north-east-lottery.json',
			'label' => 'North East',
		),
	);
	return apply_filters( 'rcvda_lottery_datasets', $datasets );
}

/**
 * Build a jsDelivr CDN URL for a repo file at a given ref.
 *
 * jsDelivr mirrors public GitHub repos from a CDN with permissive CORS — the
 * correct way to reference a repo file from a production front end.
 * (raw.githubusercontent.com is not a CDN, rate-limits, and is not meant for
 * production traffic.)
 */
function rcvda_lottery_cdn_url( $repo, $path, $ref = '' ) {
	$ref = $ref ? $ref : rcvda_lottery_default_ref();
	return sprintf( 'https://cdn.jsdelivr.net/gh/%s@%s/%s', $repo, rawurlencode( $ref ), ltrim( $path, '/' ) );
}

/**
 * Register (but do not enqueue) assets. Enqueued on demand by the shortcode.
 */
function rcvda_lottery_register_assets() {
	wp_register_style(
		'rcvda-lottery',
		RCVDA_LOTTERY_URL . 'assets/css/rcvda-lottery.css',
		array(),
		RCVDA_LOTTERY_VER
	);
	wp_register_script(
		'rcvda-lottery',
		RCVDA_LOTTERY_URL . 'assets/js/rcvda-lottery.js',
		array(),
		RCVDA_LOTTERY_VER,
		true
	);
}
add_action( 'init', 'rcvda_lottery_register_assets' );

/**
 * Static dashboard scaffold (controls + empty panels + footer).
 *
 * Rendered server-side so the controls and structure are present without JS;
 * the JS fetches the data and populates the panels. IDs from the standalone
 * tool are kept as classes (j-*) and queried within each container, so more
 * than one dashboard can sit on a page without colliding.
 */
function rcvda_lottery_scaffold( $title ) {
	$h1 = '' !== $title
		? '<h1 class="j-title">' . esc_html( $title ) . '</h1>'
		: '';
	ob_start();
	?>
	<div class="wrap">
	  <header class="masthead">
	    <div class="title-block">
	      <div class="eyebrow">RCVDA &middot; Funding Intelligence</div>
	      <?php echo $h1; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	      <p class="sub">Every National Lottery grant awarded to organisations across the North East, 1995&ndash;2026 &mdash; by area, theme, funder and year, in cash or real terms, as totals or per resident, with a Tees Valley lens.</p>
	    </div>
	  </header>

	  <section class="controls" aria-label="Filters">
	    <div class="ctl-row">
	      <div class="ctl">
	        <span class="ctl-label">Area</span>
	        <div class="seg j-areaSeg" role="group" aria-label="Area scope">
	          <button type="button" data-area="NE" aria-pressed="true">All North East</button>
	          <button type="button" data-area="TV" aria-pressed="false">Tees Valley</button>
	          <button type="button" data-area="NECA" aria-pressed="false">North East MSA</button>
	        </div>
	      </div>
	      <div class="ctl">
	        <span class="ctl-label">Local authority</span>
	        <select class="la-pick j-laPick" aria-label="Focus a single local authority"></select>
	      </div>
	      <div class="ctl year-wrap">
	        <span class="ctl-label">Award year <span class="year-read j-yearRead"></span></span>
	        <div class="dual">
	          <div class="track"><div class="fill j-yearFill"></div></div>
	          <input type="range" class="j-yMin" aria-label="Earliest year">
	          <input type="range" class="j-yMax" aria-label="Latest year">
	        </div>
	        <div class="presets" style="margin-top:6px">
	          <button type="button" data-span="all">All years</button>
	          <button type="button" data-span="20">20y</button>
	          <button type="button" data-span="10">10y</button>
	          <button type="button" data-span="5">5y</button>
	        </div>
	      </div>
	      <div class="ctl">
	        <span class="ctl-label">Basis</span>
	        <div class="seg j-basisSeg" role="group" aria-label="Amount basis">
	          <button type="button" data-real="0" aria-pressed="true">Nominal &pound;</button>
	          <button type="button" data-real="1" aria-pressed="false">Real 2025-26</button>
	        </div>
	      </div>
	      <div class="ctl">
	        <span class="ctl-label">Values</span>
	        <div class="seg j-phSeg" role="group" aria-label="Per resident toggle">
	          <button type="button" data-ph="0" aria-pressed="true">Total</button>
	          <button type="button" data-ph="1" aria-pressed="false">Per resident</button>
	        </div>
	      </div>
	      <button type="button" class="reset j-resetBtn">Reset all</button>
	    </div>
	    <div class="ctl">
	      <span class="ctl-label">Good cause theme</span>
	      <div class="chips j-themeChips"></div>
	    </div>
	    <div class="scope-note j-scopeNote"></div>
	  </section>

	  <section class="kpis j-kpis" aria-label="Headline figures"></section>

	  <div class="grid">
	    <section class="panel" aria-labelledby="h-theme">
	      <div class="panel-head"><h2 id="h-theme">Spend by theme</h2><span class="hint">click to isolate a theme</span></div>
	      <div class="barlist j-themeBars"></div>
	    </section>

	    <section class="panel" aria-labelledby="h-funder">
	      <div class="panel-head"><h2 id="h-funder">Spend by funder</h2><span class="hint">click to isolate a funder</span></div>
	      <div class="barlist j-funderBars"></div>
	    </section>

	    <section class="panel wide" aria-labelledby="h-la">
	      <div class="panel-head"><h2 id="h-la">Spend by local authority</h2><span class="hint">click to focus an area &middot; each authority in its own colour, Tees Valley tagged</span></div>
	      <div class="barlist j-laBars"></div>
	    </section>

	    <section class="panel wide" aria-labelledby="h-cmp">
	      <div class="panel-head"><h2 id="h-cmp">Tees Valley compared with the rest of the North East</h2><span class="hint">always both groups, whatever the area filter &middot; Tees Valley navy vs North East MSA red</span></div>
	      <div class="barlist j-compareBars"></div>
	    </section>

	    <section class="panel wide" aria-labelledby="h-trend">
	      <div class="panel-head">
	        <h2 id="h-trend">Funding over time</h2>
	        <div class="metric-toggle j-trendMetric" role="group" aria-label="Trend metric">
	          <button type="button" data-m="amt" aria-pressed="true">&pound; awarded</button>
	          <button type="button" data-m="cnt" aria-pressed="false">Grants</button>
	        </div>
	      </div>
	      <div class="chart-box"><svg class="trend j-trendSvg" viewBox="0 0 1000 340" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Stacked area chart of funding by year and theme"></svg></div>
	      <div class="legend j-trendLegend"></div>
	    </section>

	    <section class="panel wide" aria-labelledby="h-conc">
	      <div class="panel-head">
	        <h2 id="h-conc">Concentration over time</h2>
	        <span class="hint">5-year blocks &middot; reflects area/theme/funder, ignores the year slider</span>
	      </div>
	      <div class="chart-box"><svg class="trend j-concSvg" viewBox="0 0 1000 320" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Line chart of funding concentration by 5-year block"></svg></div>
	      <div class="legend">
	        <span class="li"><span class="sw" style="background:var(--conc-a)"></span>Top 10 recipients&rsquo; share of &pound;</span>
	        <span class="li"><span class="sw" style="background:var(--conc-b)"></span>&pound; to repeat recipients (funded 2+ times in the block)</span>
	        <span class="li" style="color:var(--faint)">hollow point = fewer than 30 grants (small sample)</span>
	      </div>
	    </section>

	    <section class="panel wide" aria-labelledby="h-rec">
	      <div class="panel-head">
	        <h2 id="h-rec">Top recipient organisations</h2>
	        <div class="metric-toggle j-recTop" role="group" aria-label="Number of recipients to show">
	          <button type="button" data-n="10" aria-pressed="false">10</button>
	          <button type="button" data-n="25" aria-pressed="true">25</button>
	          <button type="button" data-n="50" aria-pressed="false">50</button>
	          <button type="button" data-n="100" aria-pressed="false">100</button>
	        </div>
	      </div>
	      <div class="hint j-recHint" style="margin:-8px 0 12px"></div>
	      <div class="tbl-scroll">
	        <table class="rec">
	          <thead><tr>
	            <th class="rank">#</th>
	            <th data-sort="name">Organisation</th>
	            <th data-sort="la">Local authority</th>
	            <th class="num" data-sort="cnt">Grants</th>
	            <th class="num" data-sort="amt">Total awarded <span class="arr">&#9660;</span></th>
	            <th data-sort="theme">Main theme</th>
	          </tr></thead>
	          <tbody class="j-recBody"></tbody>
	        </table>
	      </div>
	    </section>
	  </div>

	  <footer>
	    <p><b>Sources:</b> Grants &mdash; DCMS National Lottery grants database (export 26 Aug 2026), all five Good Cause Areas; awards to organisations whose <b>registered region</b> is the North East (not application data, not spend by delivery location). Population &mdash; ONS mid-year estimates by local authority on current boundaries (Nomis, 1995&ndash;2025). Real terms &mdash; HM Treasury GDP deflators (June 2026), rebased to <b>2025-26 = 100</b>. <b>Per resident</b> figures divide spend by person-years (each year&rsquo;s population summed over the range), i.e. &pound; per resident per year; population runs to 2025, so per-resident views exclude 2026. <b>Tees Valley</b> = Darlington, Hartlepool, Middlesbrough, Redcar &amp; Cleveland, and Stockton-on-Tees. Millennium (Millennium Commission) is a closed programme; Community/NLCF (all eras) covers charitable, community, health, education &amp; environment funding.</p>
	  </footer>
	</div>
	<?php
	return ob_get_clean();
}

/**
 * [rcvda_lottery data="north-east" source="live" ref="" title=""]
 *
 * data   — dataset slug from the registry (default "north-east").
 * source — "live" (default): load from the jsDelivr CDN, falling back to the
 *          copy bundled inside the plugin if the CDN is unreachable. "bundled":
 *          use only the bundled copy — self-contained, zero external request.
 * ref    — git branch or release tag for live data (default: filterable "main").
 * title  — heading shown in the dashboard masthead (default "30 Years of Lottery
 *          Funding in the North East"; "none" suppresses the masthead heading).
 */
function rcvda_lottery_shortcode( $atts ) {
	$atts = shortcode_atts(
		array(
			'data'   => 'north-east',
			'source' => 'live',
			'ref'    => '',
			'title'  => '',
		),
		$atts,
		'rcvda_lottery'
	);

	wp_enqueue_style( 'rcvda-lottery' );
	wp_enqueue_script( 'rcvda-lottery' );

	$datasets = rcvda_lottery_datasets();
	$data     = trim( $atts['data'] );
	$set      = isset( $datasets[ $data ] ) ? $datasets[ $data ] : null;
	$source   = ( 'bundled' === strtolower( $atts['source'] ) ) ? 'bundled' : 'live';

	$bundled = RCVDA_LOTTERY_URL . 'assets/data/north-east-lottery.json';

	if ( $set && 'live' === $source ) {
		$src      = rcvda_lottery_cdn_url( $set['repo'], $set['path'], $atts['ref'] );
		$fallback = $bundled;
	} else {
		$src      = $bundled;
		$fallback = '';
	}

	$title = $atts['title'];
	if ( 'none' === strtolower( trim( $title ) ) ) {
		$title = '';
	} elseif ( '' === $title ) {
		$title = '30 Years of Lottery Funding in the North East';
	}

	$scaffold = rcvda_lottery_scaffold( $title );

	return sprintf(
		'<div class="rcvda-lottery" data-src="%s" data-fallback="%s">%s</div>',
		esc_url( $src ),
		esc_url( $fallback ),
		$scaffold // already escaped above
	);
}
add_shortcode( 'rcvda_lottery', 'rcvda_lottery_shortcode' );
