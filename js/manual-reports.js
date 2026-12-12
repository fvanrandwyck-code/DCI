// ── Reports to Watch — hand-picked committee reports ─────────────────────────────
//
// Committee reports appear in the Politics feed (behind the "Reports"
// button) in two ways:
//
//   1. AUTOMATICALLY, when the report's title passes the telecoms relevance
//      filter (e.g. "Subsea telecommunications cables: resilience and crisis
//      preparedness").
//   2. FROM THIS LIST, for relevant reports whose titles don't say so —
//      e.g. "Are we ready? Building a culture of resilience", which covers
//      subsea telecoms resilience but has no telecoms word in its title.
//      (Matching on report text isn't possible: report pages are behind
//      Cloudflare and the API often has no document attached.)
//
// Either way, the government's response to a shown report is added
// automatically once it is published — no need to list responses here.
//
// ── HOW TO ADD A REPORT ──────────────────────────────────────────────────────────
//
//   1. Find the report's publication ID. Easiest: search for its title at
//      https://committees-api.parliament.uk/api/Publications?SearchTerm=...
//      and copy the "id" of the entry whose type is "Report" — e.g.
//      "Report - Are we ready? Building a culture of resilience" -> 55828
//   2. Add { publicationId: _____ } to the array below (optionally with a
//      context: '...' line, shown under the title on the page)
//   3. Commit and push. The next run of
//      .github/workflows/refresh-politics-data.yml picks it up
//   4. To remove a report, delete its entry
//
// ── FIELDS ───────────────────────────────────────────────────────────────────────
//
//   publicationId — the report's numeric ID in Parliament's Committees API
//   context       — (optional) one or two sentences: why it matters for telecoms
//
const MANUAL_REPORTS = [
  { publicationId: 55828 }, // Lords National Resilience Committee — Are we ready? Building a culture of resilience (16 Nov 2026)
  {
    // Secondary Legislation Scrutiny Committee (26 Feb 2026): its title lists a
    // dozen instruments; the telecoms one is shown under the headline.
    publicationId: 51863,
    context: '…Draft Statement of Strategic Priorities for Telecommunications, the Management of Radio Spectrum, and Postal Services…',
  },
];
