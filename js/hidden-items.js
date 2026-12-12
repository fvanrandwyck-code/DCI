// ── Hidden items — hand-kept list of one-off items to hide ────────────────────
//
// Items that pass the telecoms relevance filter but aren't about telecoms,
// and are one-offs not worth a filter rule. Works on both trackers (Policy
// and Politics, including the homepage) by matching the item's URL.
//
// ── HOW TO HIDE AN ITEM ──────────────────────────────────────────────────────────
//
//   1. Copy the item's link from the site (the URL its headline opens)
//   2. Add { url: '...', reason: '...' } to the array below — the reason
//      is just a note for you, not shown on the site
//   3. Commit and push. Policy items disappear straight away; Politics
//      items when the page next loads (and from the data file at the next
//      run of .github/workflows/refresh-politics-data.yml)
//   4. To un-hide, delete the entry
//
const HIDDEN_ITEMS = [
  {
    url: 'https://hansard.parliament.uk/Commons/2026-07-01/debates/E2E9E17C-4D4F-4B7B-9E9F-0E98C58FD3F2/OfcomCrisisResponseProtocol',
    reason: 'Ofcom: Crisis Response Protocol (1 Jul 2026) — online safety, not telecoms',
  },
  {
    url: 'https://questions-statements.parliament.uk/written-questions/detail/2026-07-07/16453',
    reason: 'LightAware question (7 Jul 2026) — light sensitivity, not telecoms',
  },
  {
    url: 'https://www.gov.uk/government/news/world-first-mission-puts-uk-expertise-to-work-to-help-clean-up-space',
    reason: 'Space debris mission (DBIST, Oct 2026) — matched on "satellite", out of scope',
  },
];
