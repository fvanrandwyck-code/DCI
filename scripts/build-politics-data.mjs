#!/usr/bin/env node
// ── Politics data build script ──────────────────────────────────────────────
//
// Runs server-side (locally, or via the scheduled GitHub Action in
// .github/workflows/refresh-politics-data.yml) to pre-fetch and
// pre-filter Parliament data, replacing the live client-side fetch that
// used to run in every visitor's browser — Parliament's API has no fast
// path, so that took 8-20+ seconds even with progressive rendering.
// Writes data/politics-data.json, which politics.html and the homepage
// now load directly instead of calling the Parliament API themselves.
//
// Deliberately reuses js/dci-data.js's fetch/filter functions AS-IS
// (loaded via Node's vm module — the same technique used throughout this
// project's own testing all along) rather than reimplementing any fetch
// logic here. Zero duplication, zero risk of this script's filtering
// drifting out of sync with what the Policy tracker still does
// client-side for gov.uk sources.
//
// SAFETY: if the fetched data looks obviously wrong (e.g. suspiciously
// few raw items — a near-total-zero result across every chunk almost
// certainly means an API outage or schema change, not genuine silence),
// this exits non-zero WITHOUT writing the output file, so a bad run
// never overwrites good data. The GitHub Action only commits if this
// script exits successfully.

import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const DCI_DATA_PATH = join(REPO_ROOT, 'js', 'dci-data.js');
const OUTPUT_DIR = join(REPO_ROOT, 'data');
const OUTPUT_PATH = join(OUTPUT_DIR, 'politics-data.json');
const MANUAL_REPORTS_PATH = join(REPO_ROOT, 'js', 'manual-reports.js');
const MANUAL_BILLS_PATH = join(REPO_ROOT, 'js', 'manual-bills.js');
const HIDDEN_ITEMS_PATH = join(REPO_ROOT, 'js', 'hidden-items.js');

// Conservative floor — real runs during development consistently returned
// well over 100 raw items across all chunks combined. Anything below this
// is treated as a likely fetch failure rather than genuine data.
const MIN_RAW_ITEMS = 20;

// A single chunk fetch occasionally fails transiently (observed directly
// during development: one of ten parallel Questions/Statements chunk
// requests came back HTTP 403, while the identical request succeeded
// moments later on retry) — fetchParliamentaryQuestionsStreaming/
// fetchWrittenStatementsStreaming already log and skip a failed chunk
// rather than crashing (via Promise.allSettled), so a single blip doesn't
// lose the whole run, but it does mean that chunk's items are silently
// missing. Unlike a live page (where a visitor can just reload), this is
// an unattended background job, so it's worth one clean retry of the
// whole fetch before accepting a low count as a real failure.
async function fetchRawItems(context) {
  const rawItems = [];
  const [pqFailures, wsFailures] = await Promise.all([
    context.fetchParliamentaryQuestionsStreaming(newItems => rawItems.push(...newItems)),
    context.fetchWrittenStatementsStreaming(newItems => rawItems.push(...newItems)),
  ]);
  rawItems.failedSearches = [...pqFailures, ...wsFailures];
  return rawItems;
}

async function main() {
  const dciDataSource = readFileSync(DCI_DATA_PATH, 'utf8');
  // setTimeout: the Bills fetch waits between retries (fetchBillsJson).
  const context = { fetch, console, setTimeout, MANUAL_ENTRIES: [] };
  vm.createContext(context);
  // hidden-items.js first, so dci-data.js's isHiddenItem() sees HIDDEN_ITEMS.
  vm.runInContext(readFileSync(HIDDEN_ITEMS_PATH, 'utf8') + '\n' + dciDataSource, context, { filename: 'dci-data.js' });
  const notHidden = item => !context.isHiddenItem(item);

  let rawItems = await fetchRawItems(context);
  if (rawItems.length < MIN_RAW_ITEMS) {
    console.warn(`[build] First attempt returned only ${rawItems.length} raw items — retrying once.`);
    await new Promise(resolve => setTimeout(resolve, 5000));
    const retryItems = await fetchRawItems(context);
    if (retryItems.length > rawItems.length) rawItems = retryItems;
  }

  if (rawItems.length < MIN_RAW_ITEMS) {
    console.error(
      `[build] Only ${rawItems.length} raw items fetched after retry (expected at least ${MIN_RAW_ITEMS}) — ` +
      `treating as a likely API failure. Not writing output.`
    );
    process.exit(1);
  }

  // Questions/Statements use distinct id prefixes (PQ:/WS:), so no
  // cross-stream collision is possible — this is just a defensive final
  // dedupe pass, same spirit as the existing streaming functions' own
  // per-call seenIds.
  const seen = new Set();
  // Statements laid in both Houses are shown once (mergeStatementPairs).
  const items = context.mergeStatementPairs(rawItems
    .filter(item => (seen.has(item.id) ? false : (seen.add(item.id), true)))
    .filter(context.matchesPQRelevance)
    .filter(notHidden))
    .sort((a, b) => b.date.localeCompare(a.date));

  let sittingStatus = [];
  try {
    sittingStatus = await context.fetchSittingStatus();
  } catch (err) {
    console.warn('[build] Sitting status fetch failed, writing empty array:', err.message);
  }

  let committeeEvents = [];
  try {
    committeeEvents = await context.fetchUpcomingCommitteeEvents();
  } catch (err) {
    console.warn('[build] Committee events fetch failed, writing empty array:', err.message);
  }

  // Past debates from Hansard — stored separately from items so the
  // homepage's "Latest Questions & Statements" list is unchanged; the
  // Politics page merges them into its feed behind the "Debates" button.
  let debates = [];
  let debateFailures = [];
  try {
    ({ items: debates, failedSearches: debateFailures } = await context.fetchPastDebates());
  } catch (err) {
    console.warn('[build] Past debates fetch failed, writing empty array:', err.message);
    debateFailures = [`Hansard debates: ${err.message}`];
  }

  // Committee reports — incremental: pass in the previous data file's
  // reports so only recent publications need fetching (see
  // fetchCommitteeReports in dci-data.js). MANUAL_REPORTS is a `const`,
  // so it's read back via the same globalThis shim as build-bills-data.mjs.
  let previousReports = null;
  let previousBills = null;
  if (existsSync(OUTPUT_PATH)) {
    try {
      const previous = JSON.parse(readFileSync(OUTPUT_PATH, 'utf8'));
      previousReports = { reports: previous.reports, complete: previous.reportsComplete === true };
      if (Array.isArray(previous.bills)) previousBills = { bills: previous.bills, checkedAt: previous.billsCheckedAt || null };
    } catch (err) {
      console.warn('[build] Could not read previous data file, fetching full report history:', err.message);
    }
  }
  const manualContext = {};
  vm.createContext(manualContext);
  manualContext.globalThis = manualContext;
  vm.runInContext(readFileSync(MANUAL_REPORTS_PATH, 'utf8') + '\nglobalThis.MANUAL_REPORTS = MANUAL_REPORTS;',
    manualContext, { filename: 'manual-reports.js' });

  let reports = [];
  let reportsComplete = false;
  let reportFailures = [];
  try {
    ({ items: reports, complete: reportsComplete, failedSearches: reportFailures } =
      await context.fetchCommitteeReports(previousReports, manualContext.MANUAL_REPORTS || []));
  } catch (err) {
    console.warn('[build] Committee reports fetch failed:', err.message);
    reportFailures = [`Committee reports: ${err.message}`];
    // Keep the previous reports rather than blanking the section.
    if (previousReports && Array.isArray(previousReports.reports)) {
      reports = previousReports.reports;
      reportsComplete = previousReports.complete;
    }
  }

  // Bills introduced — incremental like reports (see fetchIntroducedBills
  // in dci-data.js): the first run reads every bill once, later runs only
  // re-check bills updated since the previous run.
  let bills = previousBills ? previousBills.bills : [];
  let billsCheckedAt = previousBills ? previousBills.checkedAt : null;
  let billFailures = [];
  // Bills to Watch IDs (MANUAL_BILLS is a const: same globalThis shim as above).
  const billsContext = {};
  vm.createContext(billsContext);
  billsContext.globalThis = billsContext;
  vm.runInContext(readFileSync(MANUAL_BILLS_PATH, 'utf8') + '\nglobalThis.MANUAL_BILLS = MANUAL_BILLS;',
    billsContext, { filename: 'manual-bills.js' });
  const watchedBillIds = (billsContext.MANUAL_BILLS || []).map(b => b.billId);
  try {
    ({ items: bills, checkedAt: billsCheckedAt, failedSearches: billFailures } =
      await context.fetchIntroducedBills(previousBills, watchedBillIds));
  } catch (err) {
    console.warn('[build] Bills fetch failed, keeping previous bills:', err.message);
    billFailures = [`Bills: ${err.message}`];
  }

  const output = {
    generatedAt: new Date().toISOString(),
    items,
    debates: debates.filter(notHidden),
    reports: reports.filter(notHidden),
    reportsComplete,
    bills: bills.filter(notHidden),
    billsCheckedAt,
    sittingStatus,
    committeeEvents,
  };

  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n');
  console.log(
    `[build] Wrote ${items.length} items, ${debates.length} past debates, ${reports.length} committee reports, ${bills.length} bills` +
    `${reportsComplete ? '' : ' (history incomplete)'}, ${sittingStatus.length} sitting statuses, ` +
    `${committeeEvents.length} committee events to ${OUTPUT_PATH}`
  );

  // A keyword search that still failed after split-and-retry means some
  // questions/statements may be missing. Like refresh-bills-data.yml's
  // held_back signal: don't fail this script (so the data that DID arrive
  // is still committed), but tell the workflow, whose last step then turns
  // the run red so GitHub emails a failure notification.
  const failedSearches = [...(rawItems.failedSearches || []), ...debateFailures, ...reportFailures, ...billFailures];
  for (const f of failedSearches) console.log(`::warning::Search still failed after retry: ${f}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `search_failed=${failedSearches.length > 0}\n`);
  }
  if (failedSearches.length > 0) {
    console.warn(`[build] ${failedSearches.length} search(es) still failed after retry — see ::warning:: annotations.`);
  }
}

main().catch(err => {
  console.error('[build] Fatal error:', err);
  process.exit(1);
});
