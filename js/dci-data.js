// ── Sources ────────────────────────────────────────────────────────────────────
//
// Each group maps to one filter button and can pull from multiple gov.uk
// organisation slugs — the current department plus its immediate predecessor.
// All use the gov.uk search API (Access-Control-Allow-Origin: *) so no
// proxy is needed.
//
// Orgs are listed current-first within each group. Where a document is tagged
// to both a current and a legacy department (common during gov.uk re-tagging),
// the current department's tag wins after deduplication.
//
// DCMS  group: Department for Digital, Culture, Media and Sport (current)
//              + DCMS (closed 20 July 2026) + DSIT (closed 2 November 2026)
// DBIST group: DBIST (current) + DBT  (immediate predecessor)
// Ofcom group: Ofcom formal publications on gov.uk only
//              Items from ofcom.org.uk (Cloudflare-blocked) go in manual-entries.js
// UKSA  group: UK Space Agency — telecoms/connectivity is one narrow slice of
//              a much broader remit (climate/planetary science, defense,
//              general space commerce), so bare keyword matching against it
//              is noisier than DCMS/DBIST/Ofcom's already telecoms-adjacent
//              content. See matchesUKSARelevance() below for the tightening
//              applied specifically to this group.
//
const SOURCES = {
  DCMS: {
    orgs: [
      { slug: 'department-for-digital-culture-media-and-sport',   tag: 'DCMS',  label: 'DCMS'  },
      { slug: 'department-for-culture-media-and-sport',          tag: 'DCMS',  label: 'DCMS'  },
      { slug: 'department-for-science-innovation-and-technology', tag: 'DSIT',  label: 'DSIT'  },
      // DCMS's executive agency (gov.uk lists DCMS as its parent)
      { slug: 'building-digital-uk',                              tag: 'BDUK',  label: 'BDUK'  },
    ],
  },
  DBIST: {
    orgs: [
      { slug: 'department-for-business-innovation-science-and-trade', tag: 'DBIST', label: 'DBIST' },
      { slug: 'department-for-business-and-trade',                    tag: 'DBT',   label: 'DBT'   },
      // Shown under the DBIST filter button since Dec 2026; items keep the
      // "UKSA" label and their own relevance rules (matchesUKSARelevance).
      { slug: 'uk-space-agency',                                      tag: 'UKSA',  label: 'UKSA'  },
    ],
  },
  Ofcom: {
    orgs: [
      { slug: 'ofcom', tag: 'Ofcom', label: 'Ofcom' },
    ],
  },
  // Added Dec 2026 after testing 12 months of each organisation's gov.uk
  // items: most of their matches were generic ("infrastructure", "network"),
  // so they use the stricter filter (see STRICT_GROUPS below).
  CMA: {
    orgs: [
      { slug: 'competition-and-markets-authority', tag: 'CMA', label: 'CMA' },
    ],
  },
  MHCLG: {
    orgs: [
      { slug: 'ministry-of-housing-communities-local-government', tag: 'MHCLG', label: 'MHCLG' },
    ],
  },
  HomeOffice: {
    orgs: [
      { slug: 'home-office', tag: 'HomeOffice', label: 'Home Office' },
    ],
  },
};

// Lookup: tag → { group, label } — used when resolving manual-entries.js items
const TAG_META = {};
for (const [groupId, group] of Object.entries(SOURCES)) {
  for (const org of group.orgs) {
    TAG_META[org.tag] = { group: groupId, label: org.label };
  }
}

// ── Format → Type label mapping ────────────────────────────────────────────────
//
// Maps gov.uk API `format` field values to display labels. The first block
// groups formats into the site's core labels; the second (Dec 2026) covers
// every other format the tracked departments publish, using gov.uk's own
// on-page caption where one exists (e.g. "Transparency data", "Collection")
// and a plain name otherwise. Unlisted raw values fall back to the raw value.
//
const FORMAT_LABELS = {
  open_consultation:         'Consultation',
  closed_call_for_evidence:  'Consultation',
  consultation_outcome:      'Consultation',
  call_for_evidence_outcome: 'Consultation',
  open_call_for_evidence:    'Call for evidence',
  decision:                  'Decision',
  guidance:                  'Guidance',
  detailed_guide:            'Guidance',
  statutory_guidance:        'Guidance',
  notice:                    'Notice',
  policy_paper:              'Policy paper',
  research:                  'Report',
  independent_report:        'Report',
  corporate_report:          'Report',
  press_release:             'Press release',
  news_story:                'Press release',
  speech:                    'Press release',
  correspondence:            'Press release',
  official_statistics:       'Statistics',
  statistics_announcement:   'Statistics',
  statistics:                'Statistics',
  national_statistics:       'Statistics',
  statistical_data_set:      'Statistics',
  closed_consultation:       'Consultation',
  // gov.uk's own on-page caption
  transparency:              'Transparency data',
  document_collection:       'Collection',
  international_treaty:      'International treaty',
  case_study:                'Case study',
  foi_release:               'FOI release',
  form:                      'Form',
  impact_assessment:         'Impact assessment',
  promotional:               'Promotional material',
  licence_transaction:       'Licence',
  oral_statement:            'Oral statement to Parliament',
  written_statement:         'Written statement to Parliament',
  government_response:       'Government response',
  authored_article:          'Authored article',
  regulation:                'Regulation',
  standard:                  'Standard',
  // No caption on gov.uk; named after gov.uk's own finders where possible
  business_finance_support_scheme:  'Business support scheme',
  algorithmic_transparency_record:  'Algorithmic transparency record',
  ai_assurance_portfolio_technique: 'AI assurance technique',
  statutory_instrument:      'Statutory instrument',
  manual:                    'Manual',
  manual_section:            'Manual',
  guide:                     'Guide',
  answer:                    'Guide',
  smart_answer:              'Service',
  transaction:               'Service',
  local_transaction:         'Service',
  cma_case:                  'Case',
};

function mapFormat(raw) {
  return FORMAT_LABELS[raw] || raw;
}

// gov.uk API `format` values that are never real content — org index pages,
// topic finders, nav scaffolding, etc. Identified as "definitely noise"
// during the Type tag work above but never actually excluded from results,
// only from the display mapping. Filtered out wherever items are fetched so
// none of this can surface anywhere on the site.
const EXCLUDED_FORMATS = new Set([
  'organisation',
  'finder',
  'topical_event',
  'about',
  'our_governance',
  'media_enquiries',
  'step_by_step_nav',
  // Departments' corporate "about" pages (added Dec 2026)
  'accessible_documents_policy',
  'complaints_procedure',
  'personal_information_charter',
  'publication_scheme',
  'recruitment',
  'modern_slavery_statement',
  'welsh_language_scheme',
  'equality_and_diversity',
  'procurement',
]);

// Keywords used to filter items for telecoms relevance.
// Applied identically to every item from every source.
// Extend this list as coverage needs change.
const KEYWORDS = [
  'telecoms', 'telecom', 'telephone', 'broadband', 'mobile', 'spectrum',
  '5G', '4G', 'fibre', 'fiber', 'Ofcom', 'BDUK', 'Openreach',
  'gigabit', 'connectivity', 'infrastructure', 'network',
  'rollout', 'coverage', 'roaming', 'satellite',
  'radiofrequency', 'jammer',
  // Added to widen satellite/spectrum recall — each tested individually
  // against real gov.uk and Parliament data with zero false positives
  // (see project notes). Being multi-word phrases already makes
  // "spectrum auction"/"orbital slot"/"direct-to-device"/"low earth
  // orbit" precise on their own — no compound-phrase tightening needed,
  // same principle already used for existing tightening compounds
  // elsewhere. Deliberately excludes bare "LEO": confirmed as a real,
  // recurring false-positive source (collides with the surname of a
  // sitting peer, Lord Leong, among unrelated matches) — "low earth
  // orbit" already covers the legitimate signal without that risk.
  'spectrum auction', 'orbital slot', 'non-geostationary', 'NGSO',
  'direct-to-device', 'D2D', 'low earth orbit',
  // Added Dec 2026: getting people online is in scope (e.g. the 2 Dec 2026
  // Westminster Hall debate "Digital exclusion"; DCMS's Digital Inclusion
  // Action Plan). Tested since July 2024: ~56 + ~47 written questions,
  // mostly DCMS "Digital Technology: Disadvantaged"; a little GP/NHS
  // digital-access noise accepted.
  'digital exclusion', 'digital inclusion',
  // Added Dec 2026: the future of TV distribution (terrestrial transmission
  // vs broadband/IPTV, and what it means for spectrum and networks) is in
  // scope. These phrases count on both trackers, unaffected by the online
  // safety/broadcasting exclusion. Bare "DTT" deliberately left out (also
  // means double taxation treaty).
  'TV distribution', 'television distribution', 'future of TV',
  'digital terrestrial television', 'terrestrial television', 'IPTV',
];

// ── Helpers ────────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// WHOLE-WORD MATCHING (Dec 2026) — every keyword check on the site goes
// through hasTerm(): a keyword or phrase must stand as whole words, plurals
// allowed ("network"/"networks"), so "mobile" no longer matches inside
// "automobile", "4G" inside "2.4GHz"/"Go4Growth", or "network" inside
// "networking". "telecom" also matches "telecommunication(s)", which it
// matched before as a substring and which isn't a keyword of its own, and
// "fibre"/"fiber" may end a longer word, so company names like nexfibre and
// CityFibre still count.
const TERM_SUFFIXES = { telecom: '(?:s|munications?)?' };
const TERM_PREFIXES = { fibre: '[a-z]*', fiber: '[a-z]*' };
const termRegexCache = new Map();

function hasTerm(text, term) {
  const t = term.toLowerCase();
  let re = termRegexCache.get(t);
  if (!re) {
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(`(?<![a-z0-9])${TERM_PREFIXES[t] || ''}${escaped}${TERM_SUFFIXES[t] || '(?:s|es)?'}(?![a-z0-9])`);
    termRegexCache.set(t, re);
  }
  return re.test(text);
}

// "Ofcom" and "network" (alone or together) don't make a Policy item
// relevant when the item is about online safety or broadcasting, e.g.
// Ofcom's "Online Safety Act section 128 annual report" or "Proportion of
// public service broadcaster network hours made outside London". Same word
// list as the Politics tracker's ONLINE_SAFETY_OR_BROADCASTING (defined
// further down); on the Politics side "network" already needs a telecoms
// phrase such as "mobile network" (PQ_TIGHTENED_TERMS).
const WEAK_ON_ONLINE_SAFETY_OR_BROADCASTING = new Set(['ofcom', 'network']);

function onlyWeakTermsOnOnlineSafety(text, matchedKeywords) {
  return matchedKeywords.length > 0
    && matchedKeywords.every(k => WEAK_ON_ONLINE_SAFETY_OR_BROADCASTING.has(k.toLowerCase()))
    && ONLINE_SAFETY_OR_BROADCASTING.test(text);
}

// STRICTER FILTER — used for gov.uk business support schemes and for the
// sources in STRICT_GROUPS. The generic words below don't count on their own
// (whole-word matching, see hasTerm above, applies everywhere).
// Tested Dec 2026 against 12 months of real items:
//   business support schemes — 264 schemes, 15 passed the normal filter, only
//     the Gigabit Broadband Voucher Scheme and ARTES genuinely telecoms
//     ("peer networking opportunities", "Go4Growth", ...)
//   CMA — 28 → 5 genuine (BT/TalkTalk, nexfibre, mobile radio network
//     services order) once Apple/Google "mobile platform" items are excluded
//   MHCLG — 36 → telecoms building/fibre directions, digital inclusion;
//     drops ~27 planning/housing "infrastructure" items
//   Home Office — 11 → Emergency Services Network, telecoms fraud items
const SCHEME_GENERIC_KEYWORDS = new Set(['network', 'infrastructure', 'connectivity', 'coverage', 'rollout']);
const STRICT_GROUPS = new Set(['CMA', 'MHCLG', 'HomeOffice']);

// Text rules applied before matching, per source group: each takes the
// lower-cased title + summary and returns it with off-topic words removed.
const GROUP_TEXT_EXCLUSIONS = {
  // Apple/Google "mobile platform" items are app-store regulation, not telecoms
  CMA: [text => text.replace(/mobile platforms?/g, ' ')],
  HomeOffice: [
    // hemp licensing: "for the production of seed and fibre"
    text => /hemp|cannabis/.test(text) ? text.replace(/fib(re|er)/g, ' ') : text,
    // detainees'/prisoners' phones, not networks
    text => /removal centres?|detainees?|prisons?|prisoners?/.test(text) ? text.replace(/mobile phones?/g, ' ') : text,
  ],
};

// POLICY PHRASE-ONLY TERMS (Dec 2026): "infrastructure", "network" and
// "rollout" only count inside a telecoms phrase (e.g. "digital
// infrastructure", "Shared Rural Network"), using the Politics tracker's
// tested phrase lists plus phrases the Policy test showed were needed.
// Built on first use because PQ_TIGHTENED_TERMS is defined further down.
let policyPhraseTerms = null;
function getPolicyPhraseTerms() {
  if (!policyPhraseTerms) {
    policyPhraseTerms = {
      infrastructure: [...PQ_TIGHTENED_TERMS.infrastructure,
        'access to infrastructure', 'undersea infrastructure', 'subsea infrastructure'],
      network: [...PQ_TIGHTENED_TERMS.network, 'shared rural network', 'emergency services network',
        'gigabit network', 'open networks', 'network and information systems'],
      rollout: [],
    };
  }
  return policyPhraseTerms;
}

function matchesKeyword(item) {
  if (isHiddenItem(item)) return false;
  let text = (item.title + ' ' + item.context).toLowerCase();
  for (const rule of GROUP_TEXT_EXCLUSIONS[item.group] || []) text = rule(text);
  const strict = item.rawFormat === 'business_finance_support_scheme' || STRICT_GROUPS.has(item.group);
  const phraseTerms = getPolicyPhraseTerms();
  const matched = KEYWORDS.filter(kw => {
    const k = kw.toLowerCase();
    if (strict && SCHEME_GENERIC_KEYWORDS.has(k)) return false;
    if (phraseTerms[k]) return phraseTerms[k].some(phrase => hasTerm(text, phrase));
    return hasTerm(text, kw);
  });
  if (matched.length === 0) return false;
  // Outside Ofcom's own feed, "Ofcom" alone doesn't count (e.g. DCMS's
  // Telegraph Media Group public interest test reports) unless it's in the
  // headline (e.g. Ofcom chair appointments, letters to Ofcom) — the same
  // rule the Politics tracker uses for debates. The online safety/
  // broadcasting exclusion below still applies.
  if (item.group !== 'Ofcom' && matched.every(k => k.toLowerCase() === 'ofcom')
      && !hasTerm(item.title.toLowerCase(), 'ofcom')) return false;
  return !onlyWeakTermsOnOnlineSafety(text, matched);
}

// ── Fetching ───────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50;

// Picks which org in the group an item is labelled with: the first org in the
// group's list that the item is tagged to on gov.uk (falling back to the org
// whose slug it was fetched from). This makes "current department wins" hold
// even when the copy from a legacy department arrives on an earlier page.
function ownerOrg(groupId, fetchedOrg, result) {
  const tagged = new Set((result.organisations || []).map(o => o.slug));
  return SOURCES[groupId].orgs.find(o => tagged.has(o.slug)) || fetchedOrg;
}

// Returns { items, rawCount, total } — rawCount is the number of API results
// consumed by this page (before the noise-format exclusion), which callers
// need for pagination offsets; total lets callers detect exhaustion.
async function fetchOrgSlug(groupId, org, start = 0) {
  const apiUrl = `https://www.gov.uk/api/search.json?filter_organisations=${org.slug}&order=-public_timestamp&count=${PAGE_SIZE}&start=${start}`;
  const res = await fetch(apiUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const rawResults = data.results || [];
  const results     = rawResults.filter(r => !EXCLUDED_FORMATS.has(r.format));
  const total       = data.total || 0;

  const items = results.map(r => {
    const owner = ownerOrg(groupId, org, r);
    return {
    id:        owner.tag + ':' + r.link,
    source:    owner.tag,
    group:     groupId,
    label:     owner.label,
    rawFormat: r.format || '',
    type:      mapFormat(r.format || ''),
    date:      r.public_timestamp ? r.public_timestamp.slice(0, 10) : '',
    title:     r.title || '',
    context:   r.description || '',
    url:       'https://www.gov.uk' + r.link,
    deadline:  null,
    };
  });

  return { items, rawCount: rawResults.length, total };
}

// Returns { items, orgOffsets, orgExhausted } so callers can track pagination state.
async function fetchGroup(groupId) {
  const group = SOURCES[groupId];
  const results = await Promise.allSettled(
    group.orgs.map(org => fetchOrgSlug(groupId, org, 0))
  );

  const items = [];
  const orgOffsets  = {}; // orgSlug → nextStart
  const orgExhausted = {}; // orgSlug → boolean

  for (const [i, result] of results.entries()) {
    const org = group.orgs[i];
    if (result.status === 'fulfilled') {
      const { items: orgItems, rawCount, total } = result.value;
      items.push(...orgItems);
      orgOffsets[org.slug]   = rawCount;
      orgExhausted[org.slug] = rawCount < PAGE_SIZE || rawCount >= total;
    } else {
      console.warn(`[DCI] ${org.tag} fetch failed:`, result.reason);
      orgOffsets[org.slug]   = 0;
      orgExhausted[org.slug] = false;
    }
  }
  return { items, orgOffsets, orgExhausted };
}

// Fetches closing dates from the gov.uk content API for open consultation and
// call-for-evidence items. Mutates items in place; per-item failures are silent
// so the feed still renders without a bar if the content API call fails.
async function fetchDeadlines(items) {
  const targets = items.filter(item =>
    item.rawFormat === 'open_consultation' ||
    item.rawFormat === 'open_call_for_evidence'
  );
  if (targets.length === 0) return;

  await Promise.allSettled(
    targets.map(async item => {
      const path = item.url.replace('https://www.gov.uk', '');
      const res = await fetch('https://www.gov.uk/api/content' + path);
      if (!res.ok) return;
      const data = await res.json();
      if (data.details && data.details.closing_date) {
        item.deadline = data.details.closing_date;
      }
    })
  );
}

// ── Deadline bar ───────────────────────────────────────────────────────────────

const DEADLINE_TYPES = new Set(['Consultation', 'Call for evidence']);

function renderDeadlineBar(item) {
  if (!item.deadline || !DEADLINE_TYPES.has(item.type)) return '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const published = new Date(item.date + 'T00:00:00');
  const deadline  = new Date(item.deadline);

  const total    = deadline - published;
  const elapsed  = today - published;
  const fraction = total <= 0 ? 1 : Math.min(Math.max(elapsed / total, 0), 1);
  const pct      = Math.round(fraction * 100);
  const isPast   = today > deadline;

  let colorClass;
  if (isPast || fraction >= 0.75) colorClass = 'bar-red';
  else if (fraction >= 0.5)       colorClass = 'bar-amber';
  else                            colorClass = 'bar-green';

  const verb     = isPast ? 'Closed' : 'Closes';
  const dateText = deadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return `
      <div class="deadline-bar">
        <div class="deadline-bar-track">
          <div class="deadline-bar-fill ${colorClass}" style="width:max(${pct}%,4px)"></div>
        </div>
        <span class="deadline-label${isPast ? ' deadline-past' : ''}">${verb} ${dateText}</span>
      </div>`;
}

// ── Bill stage tracker ───────────────────────────────────────────────────────
//
// bill.stages (when present) is a fully pre-computed array of
// { reached, current, house, name } records, built server-side by
// scripts/build-bills-data.mjs: reached-stage name/house come straight
// from the Bills API's own stage history; upcoming-stage name/house come
// from a fixed backbone the build script owns (not loaded into the
// browser — nothing here needs it). This function just draws whatever
// it's given — no stage-mapping logic happens at render time. Empty/
// absent for withdrawn, defeated, or never-successfully-fetched bills;
// renderBillHtml() (politics-page.js) skips calling this for those.
//
// A stage is only ever coloured once it's actually been reached:
// upcoming stages stay hollow/neutral regardless of which House they'll
// eventually belong to, since colouring them ahead of time would assert
// a House-passage that hasn't happened yet. Royal Assent is never
// House-coloured — it isn't a Commons or Lords event. The "Consideration
// of Amendments" (ping-pong) segment, when present at all, is always
// either reached or current — it's only added to the array once the
// bill's real history shows it actually happened (see the build script's
// PING_PONG_STAGE_IDS), never shown as a hollow/upcoming placeholder.
function renderStageTracker(bill) {
  const dots = bill.stages.map(stage => {
    const houseClass = stage.reached && stage.house ? ` stage-dot-${stage.house.toLowerCase()}` : '';
    let cls;
    if (stage.current) cls = 'stage-dot-current';
    else if (stage.reached) cls = 'stage-dot-complete';
    else cls = 'stage-dot-upcoming';

    const tooltip = stage.house ? `${stage.name} (${stage.house})` : stage.name;
    return `<span class="stage-dot ${cls}${houseClass}" title="${escapeHtml(tooltip)}"></span>`;
  }).join('');

  return `
      <div class="stage-tracker">
        <div class="stage-tracker-track">${dots}</div>
      </div>`;
}

// "Lords Report stage" / "Commons 2nd reading" / "Royal Assent" — the
// Bills API's own stage descriptions already carry correct Parliamentary
// wording (e.g. "Report stage", "1st reading", "Committee of the whole
// House"), so this is a plain House prefix, not pattern-matching on the
// stage name. Stages with no House (Royal Assent) get no prefix.
function formatStageStatus(stageName, house) {
  return house ? `${house} ${stageName}` : stageName;
}

// Feeds the consolidated "Status | ..." line in renderBillHtml() (see
// politics-page.js). For end states (Royal Assent, withdrawn, defeated,
// never-successfully-fetched) the current-stage/next-milestone pairing
// doesn't apply cleanly, so those get their own simpler phrasing instead
// of "Status | {stage}. {milestone}".
function buildBillStatusLine(bill) {
  if (bill.status === 'unavailable') return 'Status unavailable';
  if (bill.status === 'withdrawn' || bill.status === 'defeated' || bill.status === 'act') {
    return `Status | ${bill.nextMilestone}`;
  }
  const statusText = formatStageStatus(bill.currentStageName, bill.currentStageHouse);
  return `Status | ${statusText}. ${bill.nextMilestone}`;
}

// ── Manual entries ─────────────────────────────────────────────────────────────
//
// Converts js/manual-entries.js (loaded before this script) into the same
// item shape as the automated sources. Used by the main feed and by the
// Open Consultations box.
//
function getManualItems() {
  return (typeof MANUAL_ENTRIES !== 'undefined' ? MANUAL_ENTRIES : []).map(e => {
    const meta = TAG_META[e.source] || { group: e.source, label: e.source };
    return {
      id:       'manual:' + e.url,
      source:   e.source,
      group:    meta.group,
      label:    meta.label,
      type:     e.type || '',
      date:     e.date,
      title:    e.title,
      context:  e.context || '',
      url:      e.url,
      deadline: e.deadline || null,
    };
  });
}

// ── Shared data loader ─────────────────────────────────────────────────────────
//
// Fetches all sources in parallel, merges manual entries, deduplicates by URL,
// sorts by date descending, and fetches deadlines for open consultations.
// Returns { items, seenUrls, paginationState } so the Tracker page can load
// more items on demand. The homepage only needs items.
//
async function loadAllItems() {
  const groupIds = Object.keys(SOURCES);
  const groupResults = await Promise.allSettled(
    groupIds.map(groupId => fetchGroup(groupId))
  );

  const items = [];
  const paginationOffsets = {};
  const exhaustedKeys = new Set();

  for (const [i, result] of groupResults.entries()) {
    const groupId = groupIds[i];
    paginationOffsets[groupId] = {};
    if (result.status === 'fulfilled') {
      const { items: groupItems, orgOffsets, orgExhausted } = result.value;
      items.push(...groupItems);
      paginationOffsets[groupId] = orgOffsets;
      for (const [slug, isExhausted] of Object.entries(orgExhausted)) {
        if (isExhausted) exhaustedKeys.add(`${groupId}:${slug}`);
      }
    } else {
      console.warn(`[DCI] ${groupId} group fetch failed:`, result.reason);
    }
  }

  items.push(...getManualItems());

  // Deduplicate by URL (current dept wins over legacy, as orgs are ordered current-first),
  // then sort by date descending.
  const seenUrls = new Set();
  const allItems = items
    .filter(item => {
      if (seenUrls.has(item.url)) return false;
      seenUrls.add(item.url);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  await fetchDeadlines(allItems);

  return {
    items: allItems,
    seenUrls,
    paginationState: { offsets: paginationOffsets, exhaustedKeys },
  };
}

// ── Paginated loader ───────────────────────────────────────────────────────────
//
// Fetches the next batch from each non-exhausted org, deduplicates against
// seenUrls (mutated in place), fetches deadlines for any new open consultations,
// and returns { newItems, allExhausted }.
//
// onlyGroup (optional): fetch the next page for that source group only — used
// when the Policy tracker is filtered to one source, so low-volume sources
// (e.g. MHCLG, a few telecoms items a year amid ~150 items a month) don't
// need many clicks that each also fetch every other source.
async function fetchMoreItems(paginationState, seenUrls, onlyGroup = null) {
  const { offsets, exhaustedKeys } = paginationState;

  const fetchTasks = [];
  for (const [groupId, group] of Object.entries(SOURCES)) {
    if (onlyGroup && groupId !== onlyGroup) continue;
    const groupOffsets = offsets[groupId] || {};
    for (const org of group.orgs) {
      const key = `${groupId}:${org.slug}`;
      if (exhaustedKeys.has(key)) continue;
      fetchTasks.push({ groupId, org, start: groupOffsets[org.slug] || 0, key });
    }
  }

  if (fetchTasks.length === 0) {
    return { newItems: [], allExhausted: true };
  }

  const results = await Promise.allSettled(
    fetchTasks.map(({ groupId, org, start }) => fetchOrgSlug(groupId, org, start))
  );

  const rawItems = [];

  for (const [i, result] of results.entries()) {
    const { groupId, org, start, key } = fetchTasks[i];
    if (!offsets[groupId]) offsets[groupId] = {};

    if (result.status === 'fulfilled') {
      const { items, rawCount, total } = result.value;
      rawItems.push(...items);
      const nextStart = start + rawCount;
      offsets[groupId][org.slug] = nextStart;
      if (rawCount < PAGE_SIZE || nextStart >= total) exhaustedKeys.add(key);
    } else {
      console.warn(`[DCI] Load more failed for ${org.tag}:`, result.reason);
    }
  }

  const newItems = rawItems.filter(item => {
    if (seenUrls.has(item.url)) return false;
    seenUrls.add(item.url);
    return true;
  });

  newItems.sort((a, b) => b.date.localeCompare(a.date));

  await fetchDeadlines(newItems);

  const allExhausted = fetchTasks.every(({ key }) => exhaustedKeys.has(key));
  return { newItems, allExhausted };
}

// ── Open consultations loader ──────────────────────────────────────────────────
//
// Queries every org slug specifically for open_consultation and
// open_call_for_evidence formats, guaranteeing completeness regardless of
// how much other content has been published since. Used by the homepage only.
// Returns items with deadlines populated; keyword filtering is done by the caller.
//
async function fetchOpenConsultationsItems() {
  const OPEN_FORMATS = ['open_consultation', 'open_call_for_evidence'];
  const fetchTasks = [];

  for (const [groupId, group] of Object.entries(SOURCES)) {
    for (const org of group.orgs) {
      for (const format of OPEN_FORMATS) {
        fetchTasks.push({ groupId, org, format });
      }
    }
  }

  const results = await Promise.allSettled(
    fetchTasks.map(({ groupId, org, format }) =>
      fetch(`https://www.gov.uk/api/search.json?filter_organisations=${org.slug}&filter_format=${format}&order=-public_timestamp&count=50`)
        .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
        .then(data => (data.results || [])
          .filter(r => !EXCLUDED_FORMATS.has(r.format))
          .map(r => ({
            id:        ownerOrg(groupId, org, r).tag + ':' + r.link,
            source:    ownerOrg(groupId, org, r).tag,
            group:     groupId,
            label:     ownerOrg(groupId, org, r).label,
            rawFormat: r.format || format,
            type:      mapFormat(r.format || format),
            date:      r.public_timestamp ? r.public_timestamp.slice(0, 10) : '',
            title:     r.title || '',
            context:   r.description || '',
            url:       'https://www.gov.uk' + r.link,
            deadline:  null,
          })))
    )
  );

  const seenUrls = new Set();
  const items = [];

  for (const [i, result] of results.entries()) {
    const { org, format } = fetchTasks[i];
    if (result.status === 'fulfilled') {
      for (const item of result.value) {
        if (!seenUrls.has(item.url)) {
          seenUrls.add(item.url);
          items.push(item);
        }
      }
    } else {
      console.warn(`[DCI] ${org.tag} ${format} fetch failed:`, result.reason);
    }
  }

  await fetchDeadlines(items);

  // Add manual entries (e.g. Ofcom consultations from ofcom.org.uk) that have
  // a deadline and are a consultation or call for evidence. Closed ones are
  // dropped later by renderOpenConsultations.
  const OPEN_TYPES = new Set(['Consultation', 'Call for evidence']);
  for (const item of getManualItems()) {
    if (item.deadline && OPEN_TYPES.has(item.type) && !seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      items.push(item);
    }
  }

  return items;
}

// ── Parliamentary Written Questions ──────────────────────────────────────────
//
// Politics tracker data source: UK Parliament's Written Questions API.
// Unlike gov.uk's search, which is already scoped to a single department,
// this API searches the full text of every written question ever tabled —
// so broad KEYWORDS terms ("infrastructure", "network", "coverage") match
// huge, mostly-irrelevant volumes here. Testing showed the API's latency
// scales with the number of OR'd search terms in a single call, not with
// how many results those terms match: one call joining all of KEYWORDS
// times out / 500s, but splitting into several smaller parallel calls (5-6
// terms each) stays fast without losing any recall — no need to narrow the
// keywords themselves. PARLIAMENT_START scopes results to the current
// Parliament (elected 4 July 2024) rather than a rolling recent window,
// since the site's public affairs audience wants to see what current
// MPs/Lords have said since being elected.
//
// The API has no sort/order parameter — result order is relevance-based,
// not chronological, though it empirically clusters toward recent items.
// Items are re-sorted by dateTabled client-side, same as everywhere else
// on the site; this is an approximation until "Load more" pagination
// (added later, same as the Policy tracker) makes it exhaustive.
//
const PQ_API_BASE      = 'https://questions-statements-api.parliament.uk/api/writtenquestions/questions';
const PQ_CHUNK_SIZE    = 6;
const PARLIAMENT_START = '2024-07-04';
const PQ_TAKE          = 50;

// Short display labels for departments that answer telecoms-relevant PQs —
// mirrors the SOURCES tag style used elsewhere. Falls back to the raw
// answeringBodyName for anything unmapped.
const PQ_ANSWERING_BODY_LABELS = {
  'Department for Culture, Media and Sport':            'DCMS',
  'Department for Digital, Culture, Media and Sport':   'DCMS',
  'Department for Science, Innovation and Technology':  'DSIT',
  'Department for Business, Innovation, Science and Trade': 'DBIST',
  'Department for Business and Trade':                  'DBT',
  'Ministry of Defence':                                'MoD',
  'Department for Transport':                           'DfT',
  'Department for Energy Security and Net Zero':        'DESNZ',
  'Foreign, Commonwealth and Development Office':       'FCDO',
};

function mapAnsweringBody(name) {
  return PQ_ANSWERING_BODY_LABELS[name] || name;
}

// TV distribution phrases get their own search batch: each batch returns
// only the newest PQ_TAKE results, and the many Freeview/terrestrial TV
// questions would otherwise crowd out the batch they share (Dec 2026 test:
// they pushed 11 digital inclusion questions out of the results).
const TV_DISTRIBUTION_TERMS = ['TV distribution', 'television distribution', 'future of TV',
  'digital terrestrial television', 'terrestrial television', 'IPTV'];
function keywordSearchChunks() {
  const tv = new Set(TV_DISTRIBUTION_TERMS);
  return [...chunkArray(KEYWORDS.filter(k => !tv.has(k)), PQ_CHUNK_SIZE), TV_DISTRIBUTION_TERMS];
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

// Most questionText values open with a fixed preamble ("To ask His
// Majesty's Government ..." / "To ask the Secretary of State for X, ...")
// before the actual question content. Stripped, with the remaining text
// re-capitalised, so it reads as a standalone sentence rather than a
// fragment starting mid-clause ("why no..." -> "Why no..."). Leaves text
// unchanged if it doesn't match either common preamble form.
function stripQuestionPreamble(text) {
  const stripped = text.replace(
    /^To ask (?:His Majesty's Government|Her Majesty's Government|the (?:Secretary of State|Minister|Chancellor|Prime Minister)[^,]*),?\s*/i,
    ''
  );
  if (stripped === text) return text;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

function truncate(text, maxLen) {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).replace(/\s+\S*$/, '') + '…';
}

// memberName/memberParty are surfaced separately (rather than folded into
// context as before) so the render layer can use the asking member as the
// item headline. Both are null when askingMember data is missing — the
// render layer falls back to the topic heading as the headline in that case.
function mapQuestionToItem(v) {
  const dateTabled = (v.dateTabled || '').slice(0, 10);
  const member = v.askingMember;
  return {
    id:            'PQ:' + v.uin,
    contentType:   'question',
    house:         v.house,
    label:         mapAnsweringBody(v.answeringBodyName || ''),
    memberName:    (member && member.name) || null,
    memberParty:   (member && member.partyAbbreviation) || null,
    title:         v.heading || truncate(stripQuestionPreamble(v.questionText || ''), 80),
    date:          dateTabled,
    dateAnswered:  v.dateAnswered ? v.dateAnswered.slice(0, 10) : null,
    context:       truncate(stripQuestionPreamble(v.questionText || ''), 180),
    url:           `https://questions-statements.parliament.uk/written-questions/detail/${dateTabled}/${v.uin}`,
  };
}

// ── Politics tracker item rendering helpers ─────────────────────────────────
//
// Shared between the Politics tracker (politics-page.js) and the
// homepage's "Latest Questions & Statements" section (home-page.js) so
// the headline format and house colouring can't drift between the two.
// Used for both item.contentType === 'question' and 'statement' — the
// two content types render identically apart from the type label and
// the "Awaiting answer" tag, which only applies to questions.

function pqHouseClass(house) {
  // "Commons and Lords": a statement made in both Houses, shown once and
  // linking to the Commons version (mergeStatementPairs), so Commons colour.
  if (house === 'Commons' || house === 'Commons and Lords') return 'pq-house-commons';
  if (house === 'Lords')   return 'pq-house-lords';
  return '';
}

// Single headline/link: "{member} ({party}) | {topic}" coloured by house
// — pipe rather than colon, since topics often contain their own colon
// (e.g. "South Eastern Main Line: Mobile Broadband"). "MP" appended for
// Commons members only (Lords titles like "Lord X" / "Baroness X"
// already convey status on their own). Falls back to the topic heading
// alone, uncoloured, when member data is missing.
function buildPoliticsHeadline(item) {
  if (!item.memberName) {
    return { html: escapeHtml(item.title), className: '' };
  }
  const mpSuffix = item.house === 'Commons' ? ' MP' : '';
  const party = item.memberParty ? ` (${escapeHtml(item.memberParty)})` : '';
  return {
    html: `${escapeHtml(item.memberName)}${mpSuffix}${party} | ${escapeHtml(item.title)}`,
    className: pqHouseClass(item.house),
  };
}

// Plain pipe-separated meta line, all in the same light grey (inherited
// from .feed-item-meta) — no per-element colour, no brackets. House
// colouring lives only on the headline above. Includes a Question/
// Statement type tag so the two content types are distinguishable at a
// glance in a merged feed; "Awaiting answer" only applies to questions —
// statements are made, not answered, and never carry a dateAnswered field.
function buildPoliticsMetaLine(item) {
  const typeLabel = item.contentType === 'report'
    ? (item.isResponse ? 'Government response' : 'Report')
    : ({ statement: 'Statement', debate: 'Debate', bill: 'Bill introduced' }[item.contentType] || 'Question');
  const parts = [escapeHtml(item.house), typeLabel, formatDate(item.date), escapeHtml(item.label)];
  if (item.contentType === 'question' && !item.dateAnswered) parts.push('Awaiting answer');
  return parts.join(' | ');
}

// Builds the API searchTerm for one chunk of KEYWORDS. The Parliament
// search splits unquoted text into separate words and matches ANY of them,
// so a phrase like "low earth orbit" or "direct-to-device" would match
// every question containing "low", "to" or "device" — swamping the 50
// results with noise, taking ~70s, and getting the whole request blocked
// by Parliament's Cloudflare bot protection (HTTP 403 on every run from
// 27 Sept to Dec 2026). Quoting any term with a space or hyphen makes the
// API match it as an exact phrase instead.
function buildSearchTerm(chunk) {
  return encodeURIComponent(
    chunk.map(term => /[\s-]/.test(term) ? `"${term}"` : term).join(' ')
  );
}

async function fetchQuestionChunk(chunk) {
  const searchTerm = buildSearchTerm(chunk);
  const url = `${PQ_API_BASE}?searchTerm=${searchTerm}&tabledWhenFrom=${PARLIAMENT_START}&expandMember=true&take=${PQ_TAKE}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.results || []).map(r => mapQuestionToItem(r.value));
}

// If a chunk's search is refused (e.g. Parliament's Cloudflare protection
// returns HTTP 403 for certain keyword combinations — confirmed for
// "orbital slot" + "D2D" + "low earth orbit" in one search, while any two
// of them pass), split the chunk in half and search each half, down to
// single keywords if needed, so one blocked combination never silently
// drops every keyword in its chunk. Only a single keyword that still fails
// is reported as a failure.
async function fetchChunkWithSplitFallback(fetchChunk, chunk, label) {
  try {
    return await fetchChunk(chunk);
  } catch (err) {
    if (chunk.length < 2) throw new Error(`"${chunk[0]}": ${err.message}`);
    const mid = Math.ceil(chunk.length / 2);
    console.warn(`[DCI] ${label} (${chunk.join(', ')}) failed (${err.message}) — retrying as two smaller searches.`);
    const halves = await Promise.allSettled([
      fetchChunkWithSplitFallback(fetchChunk, chunk.slice(0, mid), label),
      fetchChunkWithSplitFallback(fetchChunk, chunk.slice(mid), label),
    ]);
    const failed = halves.filter(h => h.status === 'rejected');
    if (failed.length === halves.length) throw failed[0].reason;
    for (const h of failed) console.warn(`[DCI] ${label} part fetch failed:`, h.reason);
    const items = halves.filter(h => h.status === 'fulfilled').flatMap(h => h.value);
    // Some keywords were still lost: record that on the result so the
    // build script can flag the run, while keeping what did succeed.
    items.partialFailures = [
      ...halves.flatMap(h => (h.status === 'fulfilled' && h.value.partialFailures) || []),
      ...failed.map(h => `${label} part: ${h.reason && h.reason.message}`),
    ];
    return items;
  }
}

// Streaming variant: calls onChunk(newItems) as soon as each of the
// parallel chunk requests resolves, rather than waiting for the slowest —
// chunks can take anywhere from a few seconds to ~20s (see PQ fetching
// notes above), so this lets the page render whatever arrives first
// instead of leaving visitors staring at a blank "Loading…" state.
// newItems is deduplicated against every chunk delivered so far and
// pre-sorted by dateTabled within itself (not merged/re-sorted against
// already-delivered chunks — see politics-page.js for how the caller
// reconciles this with a single stable page of results). Returns a
// promise that resolves once every chunk has settled (fulfilled or
// rejected), so the caller can do one final ordering pass.
function fetchParliamentaryQuestionsStreaming(onChunk) {
  const chunks = keywordSearchChunks();
  const seenIds = new Set();

  return Promise.all(
    chunks.map((chunk, i) =>
      fetchChunkWithSplitFallback(fetchQuestionChunk, chunk, `PQ chunk ${i}`)
        .then(items => {
          const newItems = [];
          for (const item of items) {
            if (seenIds.has(item.id)) continue;
            seenIds.add(item.id);
            newItems.push(item);
          }
          newItems.sort((a, b) => b.date.localeCompare(a.date));
          if (newItems.length > 0) onChunk(newItems);
          return items.partialFailures && items.partialFailures.length
            ? items.partialFailures.join('; ')
            : null;
        })
        .catch(err => {
          console.warn(`[DCI] PQ chunk ${i} (${chunk.join(', ')}) fetch failed:`, err);
          return `PQ chunk ${i} (${chunk.join(', ')}): ${err.message}`;
        })
    )
  ).then(results => results.filter(Boolean)); // resolves to a list of failed searches (empty if none)
}

// ── Written Ministerial Statements ──────────────────────────────────────────
//
// Second content type in the Politics tracker, merged into the same feed
// as Parliamentary Questions rather than shown separately. Same API
// family, same chunking/date-floor/streaming approach — see the PQ
// fetching notes above, all of which apply equally here (confirmed via
// direct investigation: same CORS, same searchTerm OR-union behaviour,
// same latency-scales-with-term-count issue the chunking works around).
//
// Statements have no "asked/answered" pair — a minister proactively
// informs Parliament, so there's no dateAnswered/"Awaiting answer"
// equivalent (handled in buildPoliticsMetaLine above). A statement made
// in one House is often mirrored by a companion statement in the other
// (see hasLinkedStatements/linkedStatements in the raw API response) —
// these are deliberately NOT collapsed here; each has its own uin and is
// treated as a genuinely distinct item, correctly attributed to its own
// House and member.
const WS_API_BASE = 'https://questions-statements-api.parliament.uk/api/writtenstatements/statements';

function mapStatementToItem(v) {
  const dateMade = (v.dateMade || '').slice(0, 10);
  const member = v.member;
  return {
    id:          'WS:' + v.uin,
    contentType: 'statement',
    house:       v.house,
    label:       mapAnsweringBody(v.answeringBodyName || ''),
    memberName:  (member && member.name) || null,
    memberParty: (member && member.partyAbbreviation) || null,
    title:       v.title || truncate(v.text || '', 80),
    date:        dateMade,
    context:     truncate(v.text || '', 180),
    url:         `https://questions-statements.parliament.uk/written-statements/detail/${dateMade}/${v.uin}`,
  };
}

async function fetchStatementChunk(chunk) {
  const searchTerm = buildSearchTerm(chunk);
  const url = `${WS_API_BASE}?searchTerm=${searchTerm}&madeWhenFrom=${PARLIAMENT_START}&expandMember=true&take=${PQ_TAKE}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.results || []).map(r => mapStatementToItem(r.value));
}

// Mirrors fetchParliamentaryQuestionsStreaming exactly — see that
// function's comment for the rationale. Dedup is scoped to this call's
// own seenIds, keyed by uin, so it never collides with question ids
// (prefixed 'PQ:' vs 'WS:').
function fetchWrittenStatementsStreaming(onChunk) {
  const chunks = keywordSearchChunks();
  const seenIds = new Set();

  return Promise.all(
    chunks.map((chunk, i) =>
      fetchChunkWithSplitFallback(fetchStatementChunk, chunk, `WS chunk ${i}`)
        .then(items => {
          const newItems = [];
          for (const item of items) {
            if (seenIds.has(item.id)) continue;
            seenIds.add(item.id);
            newItems.push(item);
          }
          newItems.sort((a, b) => b.date.localeCompare(a.date));
          if (newItems.length > 0) onChunk(newItems);
          return items.partialFailures && items.partialFailures.length
            ? items.partialFailures.join('; ')
            : null;
        })
        .catch(err => {
          console.warn(`[DCI] WS chunk ${i} (${chunk.join(', ')}) fetch failed:`, err);
          return `WS chunk ${i} (${chunk.join(', ')}): ${err.message}`;
        })
    )
  ).then(results => results.filter(Boolean)); // resolves to a list of failed searches (empty if none)
}

// ── Past debates (Hansard) ────────────────────────────────────────────────────
//
// Third content type in the Politics feed. Hansard's debate search matches
// debate TITLES only (multi-word terms must all appear), so it is run once
// per KEYWORD — ~33 quick requests — and the results merged. Only
// Westminster Hall and the Commons and Lords chambers are kept (debates,
// urgent questions, statements and oral-question items); Grand Committee,
// General Committees and Public Bill Committees are left out. Relevance is
// matchesEventRelevance(), the same rule as upcoming debates. Confirmed
// reachable from GitHub-hosted runners (Dec 2026 test).
const HANSARD_DEBATES_API = 'https://hansard-api.parliament.uk/search/debates.json';
const HANSARD_SECTIONS = new Set(['Westminster Hall', 'Commons Chamber', 'Lords Chamber']);
const HANSARD_TAKE = 100;

// Hand-picked exclusions: debates whose titles pass the filter but whose
// content (checked in Hansard) is not about telecoms. Keyed by Hansard ID.
const EXCLUDED_DEBATES = new Set([
  'C5629A1F-A12E-4A76-8417-354107992505', // NHS Trusts: Digital Infrastructure (14 Jul 2026) — NHS IT systems
  '414002A2-A793-4B39-91BA-E5081EEB32CB', // City Regions: Connectivity (10 Oct 2024) — buses and trains
]);

// Hansard's own URL slug: each word capitalised, everything but letters and
// digits removed, e.g. "4G and 5G Licences and Mobile Service Quality" →
// "4GAnd5GLicencesAndMobileServiceQuality".
function hansardSlug(title) {
  return title.split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
    .replace(/[^A-Za-z0-9]/g, '');
}

function mapDebateToItem(r) {
  const date = (r.SittingDate || '').slice(0, 10);
  const title = (r.Title || '').replace(/\s+/g, ' ').trim();
  return {
    id:          'DEB:' + r.DebateSectionExtId,
    contentType: 'debate',
    house:       r.House,
    label:       r.DebateSection,  // e.g. "Westminster Hall"
    memberName:  null,
    memberParty: null,
    title,
    date,
    context:     '',
    url:         `https://hansard.parliament.uk/${r.House}/${date}/debates/${r.DebateSectionExtId}/${hansardSlug(title)}`,
  };
}

// Returns { items, failedSearches } — items already relevance-filtered and
// sorted newest first; failedSearches lists keywords whose search failed,
// so the build script can turn the workflow run red.
async function fetchPastDebates() {
  const endDate = new Date().toISOString().slice(0, 10);
  const byId = new Map();
  const failedSearches = [];

  for (const kw of KEYWORDS) {
    const term = /[\s-]/.test(kw) ? `"${kw}"` : kw;
    try {
      for (let skip = 0; ; skip += HANSARD_TAKE) {
        const url = `${HANSARD_DEBATES_API}?queryParameters.searchTerm=${encodeURIComponent(term)}` +
          `&queryParameters.startDate=${PARLIAMENT_START}&queryParameters.endDate=${endDate}` +
          `&queryParameters.take=${HANSARD_TAKE}&queryParameters.skip=${skip}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        for (const r of data.Results || []) {
          if (HANSARD_SECTIONS.has(r.DebateSection) && !EXCLUDED_DEBATES.has(r.DebateSectionExtId)) {
            byId.set(r.DebateSectionExtId, mapDebateToItem(r));
          }
        }
        if (skip + HANSARD_TAKE >= (data.TotalResultCount || 0)) break;
      }
    } catch (err) {
      console.warn(`[DCI] Hansard debates search "${kw}" failed:`, err);
      failedSearches.push(`Hansard debates "${kw}": ${err.message}`);
    }
  }

  const items = [...byId.values()]
    .filter(matchesEventRelevance)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Ask Hansard for each debate's official web link — hansardSlug() is
  // only a fallback, as Hansard keeps some punctuation (e.g. brackets).
  await Promise.allSettled(items.map(async item => {
    const res = await fetch(`https://hansard-api.parliament.uk/search/parlisearchredirect.json?externalId=${item.id.slice(4)}`);
    if (!res.ok) return;
    const path = await res.json();
    if (typeof path === 'string' && path.startsWith('/')) item.url = 'https://hansard.parliament.uk' + path;
  }));

  return { items, failedSearches };
}

// ── Committee reports ─────────────────────────────────────────────────────────
//
// Fourth content type in the Politics feed: published select committee
// reports (all committees, both Houses and joint) and the government's
// responses to them, from Parliament's Committees API. A report is shown if
// its title passes matchesEventRelevance() or it is listed in
// js/manual-reports.js; each shown report's government response(s) are
// then added automatically. Report text can't be matched: report pages
// are behind Cloudflare (HTTP 403) and the API often has no document.
//
// The API is slow for full history (~9 minutes for ~1,500 publications
// since July 2024), so the build runs incrementally: it passes in the
// reports from the previous data file and only fetches the last
// REPORTS_RECENT_DAYS days — unless the previous file has no complete
// history yet, in which case it fetches everything once.
const COMMITTEES_API = 'https://committees-api.parliament.uk/api';
const REPORT_TYPE_IDS = [1, 2, 12]; // Report, Government Response, Special Report
const REPORTS_RECENT_DAYS = 60;
const REPORTS_TAKE = 100;

// "2nd Special Report - Subsea …: Government Response" → "Subsea …: Government Response"
function cleanReportTitle(description) {
  return (description || '').replace(/^\s*\d+\w*\s+/, '').replace(/^(Special\s+)?Report\s*[-–]\s*/i, '').trim();
}

function isResponsePublication(p) {
  return (p.type && p.type.id === 2) || /government (and \w+ )?responses?|responses? from government/i.test(p.description || '');
}

// For the relevance check, ignore a response's "…: Government and Ofcom
// Responses" / "Responses from Government, …, Ofcom" suffix — Ofcom being
// one of the responders doesn't make the report about telecoms.
function reportTitleForMatching(title) {
  return title.replace(/:\s*(government|responses?)\b.*$/i, '');
}

function reportUrl(p, committee) {
  if (p.additionalContentUrl) return p.additionalContentUrl;
  const doc = (p.documents || [])[0];
  if (doc && doc.documentId) return `https://committees.parliament.uk/publications/${p.id}/documents/${doc.documentId}/default/`;
  return committee && committee.id ? `https://committees.parliament.uk/committee/${committee.id}/` : 'https://committees.parliament.uk/';
}

function mapReportToItem(p, committee, origin) {
  const full = cleanReportTitle(p.description);
  return {
    id:          'REP:' + p.id,
    contentType: 'report',
    isResponse:  isResponsePublication(p),
    origin,                                   // 'auto' | 'watched' | 'response'
    house:       committee.house,             // 'Commons' | 'Lords' | 'Joint'
    label:       committee.name,
    memberName:  null,
    memberParty: null,
    title:       full.length > 200 ? full.slice(0, 197).trimEnd() + '…' : full,
    matchTitle:  reportTitleForMatching(full),
    date:        (p.publicationStartDate || '').slice(0, 10),
    context:     '',
    url:         reportUrl(p, committee),
    parentId:    p.responseToPublicationId ? 'REP:' + p.responseToPublicationId : null,
  };
}

function isRelevantReport(item) {
  return matchesEventRelevance({ title: item.matchTitle || item.title, context: '' });
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// previous: { reports, complete } from the last data file (or null).
// watched:  [{ publicationId, context? }] from js/manual-reports.js.
// Returns { items, complete, failedSearches }.
async function fetchCommitteeReports(previous, watched) {
  const failedSearches = [];
  const typeParams = REPORT_TYPE_IDS.map(id => `PublicationTypeIds=${id}`).join('&');
  const incremental = !!(previous && previous.complete && Array.isArray(previous.reports));
  const from = incremental
    ? new Date(Date.now() - REPORTS_RECENT_DAYS * 86400000).toISOString().slice(0, 10)
    : PARLIAMENT_START;

  // 1. Publications in the window, all committees.
  const fetched = [];
  let complete = true;
  try {
    for (let skip = 0; ; skip += REPORTS_TAKE) {
      const data = await fetchJson(`${COMMITTEES_API}/Publications?${typeParams}&StartDate=${from}` +
        `&SortOrder=PublicationDateDescending&Take=${REPORTS_TAKE}&Skip=${skip}`);
      fetched.push(...(data.items || []));
      if (skip + REPORTS_TAKE >= (data.totalResults || 0)) break;
    }
  } catch (err) {
    console.warn('[DCI] Committee publications fetch failed:', err);
    failedSearches.push(`Committee reports since ${from}: ${err.message}`);
    complete = incremental; // a failed full download stays incomplete, so the next run retries it
  }

  const byId = new Map();
  // Carry forward previous reports (re-checked against today's rules).
  if (incremental) {
    for (const item of previous.reports) {
      if (item.origin === 'auto' && !isRelevantReport(item)) continue;
      if (item.origin !== 'watched') byId.set(item.id, item);
    }
  }
  // Automatic title matches from this run's window.
  const rawById = new Map();
  for (const p of fetched) {
    rawById.set(p.id, p);
    const item = mapReportToItem(p, p.committee || {}, 'auto');
    if (isRelevantReport(item)) byId.set(item.id, item);
  }

  // 2. Hand-picked reports, looked up by ID.
  const watchedIds = new Set();
  for (const w of watched || []) {
    try {
      const p = rawById.get(w.publicationId) || await fetchJson(`${COMMITTEES_API}/Publications/${w.publicationId}`);
      rawById.set(p.id, p);
      const item = mapReportToItem(p, p.committee || {}, 'watched');
      if (w.context) item.context = w.context;
      byId.set(item.id, item);
      watchedIds.add(item.id);
    } catch (err) {
      console.warn(`[DCI] Watched report ${w.publicationId} lookup failed:`, err);
      failedSearches.push(`Watched report ${w.publicationId}: ${err.message}`);
    }
  }

  // 3. Government responses to every shown report (looked up fresh, as a
  // response can be published long after the report).
  const reports = [...byId.values()].filter(i => !i.isResponse);
  for (const report of reports) {
    const pubId = Number(report.id.slice(4));
    try {
      const p = rawById.get(pubId) || await fetchJson(`${COMMITTEES_API}/Publications/${pubId}`);
      const responses = (p.governmentResponses && p.governmentResponses.publication) || [];
      const committee = p.committee || { name: report.label, house: report.house };
      for (const r of responses) {
        const item = mapReportToItem({ ...r, responseToPublicationId: pubId }, committee, 'response');
        item.isResponse = true;
        if (!byId.has(item.id) || byId.get(item.id).origin !== 'auto') byId.set(item.id, item);
      }
    } catch (err) {
      console.warn(`[DCI] Government responses lookup for ${report.id} failed:`, err);
      failedSearches.push(`Government responses for ${report.id}: ${err.message}`);
    }
  }

  // Title each response after the report it answers, e.g. "Government
  // response: Regulation of water, energy and broadband" rather than its
  // own title (such as "Treasury minutes: …"), when that report is shown.
  for (const item of byId.values()) {
    const parent = item.isResponse && item.parentId && byId.get(item.parentId);
    if (parent && !parent.isResponse) item.title = `Government response: ${parent.title}`;
  }

  // Drop responses whose report is no longer shown (e.g. removed from the list).
  const shown = new Set(reports.map(r => r.id));
  const items = [...byId.values()]
    .filter(i => !i.isResponse || !i.parentId || shown.has(i.parentId) || isRelevantReport(i))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { items, complete, failedSearches };
}

// ── Bills introduced ──────────────────────────────────────────────────────────
//
// Fifth content type in the Politics feed: every bill introduced since the
// start of this Parliament (government and private members') whose short
// title or long title passes matchesEventRelevance(), shown once as "Bill
// introduced", dated by its 1st reading. Bills to Watch stays hand-picked
// (js/manual-bills.js); this only flags new matches so they can be promoted.
// Tested Dec 2026 on all 600 bills of sessions 39-40: 6 matches, no noise
// (the Cyber Security and Resilience Bill doesn't match on its title, which
// is why Bills to Watch remains curated).
//
// Every bill in Bills to Watch (js/manual-bills.js) is included too, even
// if its title doesn't match (e.g. the Cyber Security and Resilience Bill).
//
// The Bills API can't filter by session (its SessionId parameter is
// ignored) and its list has no long titles, so the build runs
// incrementally: the first run reads every bill's details once; later runs
// page the list (newest-updated first) only back to the previous run and
// re-check just those bills, keeping earlier matches.
const BILLS_API = 'https://bills-api.parliament.uk/api/v1';
const BILLS_FIRST_SESSION = 39;  // this Parliament's first session (from July 2024)
const BILL_TYPE_LABELS = { 1: 'Government Bill', 2: "Private Member's Bill", 5: "Private Member's Bill",
  7: "Private Member's Bill", 8: "Private Member's Bill" };

// Text shown under a bill: its long title in full if short; otherwise only
// the clause(s) that matched the telecoms filter, with "…" either side
// (e.g. "…to make provision about gigabit-capable broadband connections in
// leasehold premises…"); if no clause matched, its first ~200 characters.
const BILL_TEXT_MAX = 200;

function billSummaryText(longTitle) {
  if (longTitle.length <= BILL_TEXT_MAX) return longTitle;
  const clauses = longTitle.replace(/;?\s*and for connected purposes\.?\s*$/i, '')
    .split(';').map(c => c.trim()).filter(Boolean);
  const matched = clauses.filter(c => matchesPQRelevance({ title: c, context: '' }));
  // No leading "…" when the first matched clause is the opening "A Bill to…".
  if (matched.length) return (matched[0] === clauses[0] ? '' : '…') + matched.join('… …') + '…';
  return longTitle.slice(0, BILL_TEXT_MAX).replace(/\s+\S*$/, '') + '…';
}

function billInThisParliament(b) {
  return (b.includedSessionIds || [b.introducedSessionId]).some(id => id >= BILLS_FIRST_SESSION);
}

// The Bills API rate-limits bursts (HTTP 429 seen in Dec 2026 testing), so
// "too many requests" and server errors are retried after a growing wait
// (honouring Retry-After when given): 2s, 4s, 8s.
async function fetchBillsJson(url, attempts = 4) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= attempts) throw new Error(`HTTP ${res.status}`);
    const retryAfter = Number(res.headers.get('retry-after'));
    const waitMs = retryAfter > 0 ? Math.min(retryAfter, 30) * 1000 : 1000 * 2 ** attempt;
    await new Promise(resolve => setTimeout(resolve, waitMs));
  }
}

// previous: { bills, checkedAt } from the last data file, or null.
// watchedIds: bill IDs from Bills to Watch, always included.
// Returns { items, checkedAt, failedSearches }.
async function fetchIntroducedBills(previous, watchedIds = []) {
  const watched = new Set(watchedIds);
  const startedAt = new Date().toISOString();
  // Re-check from a day before the last run; no valid last run = full scan.
  const lastRun = previous && previous.checkedAt ? new Date(previous.checkedAt).getTime() : NaN;
  const since = Number.isFinite(lastRun) ? new Date(lastRun - 24 * 3600 * 1000).toISOString() : null;
  const failedSearches = [];

  // 1. Bills updated since the last run (all bills on the first run).
  const changed = [];
  for (let skip = 0; skip < 10000; skip += 100) {
    const page = await fetchBillsJson(`${BILLS_API}/Bills?Take=100&Skip=${skip}&SortOrder=DateUpdatedDescending`);
    const items = page.items || [];
    let reachedOld = false;
    for (const b of items) {
      if (since && b.lastUpdate && new Date(b.lastUpdate + 'Z') < new Date(since)) { reachedOld = true; break; }
      if (billInThisParliament(b)) changed.push(b);
    }
    if (reachedOld || items.length < 100) break;
  }

  // 2. Long titles for those bills (plus any Bills to Watch bill not yet
  // fetched), then the relevance check.
  const byId = new Map(((previous && previous.bills) || []).map(item => [item.billId, item]));
  const queued = new Set(changed.map(b => b.billId));
  for (const id of watched) if (!byId.has(id) && !queued.has(id)) changed.push({ billId: id });
  const queue = [...changed];
  const matched = [];
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const b = queue.shift();
      try {
        const d = await fetchBillsJson(`${BILLS_API}/Bills/${b.billId}`);
        const longTitle = (d.longTitle || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (watched.has(d.billId) || matchesEventRelevance({ title: d.shortTitle, context: longTitle })) {
          matched.push({ b: d, longTitle });
        } else {
          byId.delete(b.billId);  // e.g. renamed so it no longer matches
        }
      } catch (err) {
        failedSearches.push(`Bill ${b.billId}: ${err.message}`);
      }
    }
  }));

  // 3. 1st reading date for each match (earliest stage sitting).
  for (const { b, longTitle } of matched) {
    let date = byId.get(b.billId)?.date || '';
    try {
      const stages = await fetchBillsJson(`${BILLS_API}/Bills/${b.billId}/Stages`);
      const dates = (stages.items || []).flatMap(st => (st.stageSittings || []).map(x => (x.date || '').slice(0, 10))).filter(Boolean).sort();
      if (dates.length) date = dates[0];
    } catch (err) {
      failedSearches.push(`Bill ${b.billId} stages: ${err.message}`);
    }
    byId.set(b.billId, {
      id:          'BILL:' + b.billId,
      billId:      b.billId,
      contentType: 'bill',
      house:       b.originatingHouse,
      label:       BILL_TYPE_LABELS[b.billTypeId] || '',
      memberName:  null,
      memberParty: null,
      title:       b.shortTitle,
      date,
      context:     billSummaryText(longTitle),
      longTitle,
      url:         `https://bills.parliament.uk/bills/${b.billId}`,
    });
  }

  // Kept if it still passes the filter (re-checked each run, so filter
  // changes apply to earlier bills too) or is in Bills to Watch.
  const items = [...byId.values()]
    .filter(item => watched.has(item.billId) ||
      matchesEventRelevance({ title: item.title, context: item.longTitle || '' }))
    .filter(item => item.date && item.date >= PARLIAMENT_START)
    .sort((a, b) => b.date.localeCompare(a.date));
  return { items, checkedAt: failedSearches.length ? (previous?.checkedAt || null) : startedAt, failedSearches };
}

// PQ-specific relevance filter — NOT used by matchesKeyword() or any
// gov.uk/Policy tracker source. Several KEYWORDS terms are too broad
// against Parliament's unscoped full-text search to be useful alone —
// they only work as filters on gov.uk because that search is already
// scoped to a relevant department. Every KEYWORDS term not listed below
// still matches on its own bare presence, unchanged.
//
// - mobile / infrastructure / satellite / telephone / coverage / network:
//   fine on gov.uk, noisy here (e.g. "Mobile Power" aid programme, Ofgem
//   electricity infrastructure, MoD Skynet/satellite procurement, NHS
//   "satellite radiotherapy units", "telephone" as generic department
//   contact-line filler — confirmed 822 questions matched bare
//   "telephone", dominated by Universal Credit/HMRC/GP/immigration
//   phone-line questions — "coverage" as NHS/vaccination/media/fire-
//   service coverage — confirmed 1,270 raw matches on bare "coverage",
//   of which only 5 relied on it exclusively, and the 2 genuine ones
//   were already protected by the "mobile" compounds below — "network"
//   as proper nouns like "Network Rail" and school-sport partnership
//   names, confirmed 8 of 9 items relying on it solely were noise) —
//   require a telecoms-specific compound phrase nearby instead of the
//   bare word.
// - Ofcom: a regulator name covering broadcasting, post, and online
//   safety as well as telecoms (e.g. a Supreme Court gender-identity
//   case referencing Ofcom's broadcasting remit) — a fixed phrase list
//   doesn't fit a proper noun the way it does a common noun, so instead
//   requires co-occurrence with ANY other KEYWORDS term as corroboration.
//
// Every tightened term stays unchanged in the actual API searchTerm query
// (this is a client-side filter applied after fetching, not a change to
// what's searched for), so recall/speed are unaffected.
const PQ_TIGHTENED_TERMS = {
  mobile: [
    'mobile broadband', 'mobile coverage', 'mobile network', 'mobile phone',
    'mobile mast', 'mobile operator', 'mobile signal', 'mobile connectivity',
    'mobile infrastructure', 'mobile market',
  ],
  // "critical national infrastructure" deliberately excluded — a
  // cross-sectoral UK government term spanning energy, water, finance,
  // transport, and health as well as telecoms (confirmed: matched a
  // statement about medical device software regulation), not a
  // telecoms-specific signal the way the other compounds below are.
  infrastructure: [
    'digital infrastructure', 'telecoms infrastructure', 'telecommunications infrastructure',
    'broadband infrastructure', 'network infrastructure', 'mobile infrastructure',
    'connectivity infrastructure',
  ],
  satellite: [
    'satellite broadband', 'satellite communications', 'satellite connectivity',
    'satellite internet', 'satellite network',
  ],
  // "telephone service" deliberately excluded — that's the generic
  // "contact us" phrasing responsible for most of the 822-match noise
  // on bare "telephone", not a telecoms-specific signal.
  telephone: [
    'telephone numbers', 'telephone network', 'telephone fraud',
  ],
  coverage: [
    'mobile coverage', 'network coverage', 'signal coverage',
    'broadband coverage', 'coverage notspot', 'coverage black spot',
  ],
  // Bare "network" is dominated by proper nouns ("Network Rail", "PE and
  // School Sport Partnerships Network") rather than telecoms usage —
  // confirmed 8 of 9 items relying on it solely were noise. The one
  // genuine case (Voice over Internet Protocol, matching "Public
  // Switched Telephone Network") is already protected by the existing
  // "telephone network" compound above regardless of this list.
  network: [
    'mobile network', 'broadband network', 'telecoms network', 'telecommunications network',
    'telephone network', '5G network', '4G network', 'fibre network', 'fiber network',
    'network coverage', 'network infrastructure', 'communications network',
  ],
  ofcom: null, // special case: needs co-occurrence with any OTHER KEYWORDS term
  // Dec 2026: "rollout" alone let in e.g. "Domestic Abuse Protection Orders
  // Rollout"; like Ofcom it now needs another telecoms term.
  rollout: null,
};

// Terms that don't count as the "other telecoms term" Ofcom or rollout need:
// bare "network" (e.g. "Com Networks" in an online-crime question, Dec 2026)
// and the corroboration-only terms themselves.
const PQ_NOT_CORROBORATING = new Set(['network', 'ofcom', 'rollout']);

// Wi-Fi, mobile signal or satellite connectivity on trains is in scope, but
// these questions often rely on "rollout" (e.g. "the rollout of improved
// Wifi on GWR trains"), and "Wi-Fi" isn't a keyword; the rail-context rule
// below would also strip "connectivity". So they're recognised directly.
const RAIL_CONTEXT = /\b(trains?|railways?|rail|onboard|on-board)\b/;
const ON_TRAIN_CONNECTIVITY = /\b(wi-?fi|satellites?|mobile (?:signal|coverage|connectivity|phone signal)|internet access)\b/;

// KNOWN LIMITATION: this only ever sees item.title + item.context, both
// built from the list endpoint's ~258-char truncated text (see
// mapQuestionToItem/mapStatementToItem). The server's own searchTerm
// match is against the FULL text, so an item can legitimately match
// server-side on a keyword that appears past the truncation point and
// then fail this client-side re-check — a false negative, not a bug in
// the logic below. Confirmed in practice on a real statement whose only
// "telecoms" mention was ~300 characters past the truncated snippet.
// Applies equally to questions (never fixed there either, just never
// surfaced by a real example before). Fetching full text to close this
// gap was deliberately ruled out (one extra API call per candidate item)
// — accepted as a known gap rather than fixed for now.
// "Mobile phone" is a telecoms signal on its own (PQ_TIGHTENED_TERMS),
// except in the phones-in-schools policy debate (phone bans, "Mobile Phone
// Free Schools"), which is education policy, not telecoms. When the text
// mentions schools, pupils or classrooms, "mobile phone(s)" is ignored and
// the item must match on something else (e.g. "broadband", "mobile signal").
const SCHOOLS_CONTEXT = /\b(schools?|pupils?|classrooms?)\b/;

function matchesPQRelevance(item) {
  let text = (item.title + ' ' + item.context).toLowerCase();
  if (RAIL_CONTEXT.test(text) && ON_TRAIN_CONNECTIVITY.test(text)) return true;
  if (SCHOOLS_CONTEXT.test(text)) text = text.replace(/mobile phones?/g, ' ');
  // A minister's job title ("Minister for Youth, Gambling, Digital
  // Inclusion, Civil Society…") isn't a sign the item is about the topic.
  text = text.replace(/minister (?:for|of)[^.]{0,80}?digital inclusion/g, ' ');
  // Non-telecoms uses of telecoms words, found in Hansard debate titles
  // (Dec 2026 test: ~20 false positives since July 2024, none of them
  // genuine; no effect on the Questions feed or upcoming calendar):
  // "Transport/Rail Connectivity", "Foetal Alcohol Spectrum Disorder",
  // "Mobile Phone Theft", "Mobile Phones and Social Media: Use by Children".
  if (/\b(transport|rail|railways?|road|roads|ports?|crossings?|bus|buses|aviation|airports?|freight|fixed links?)\b/.test(text)) {
    text = text.replace(/connectivity/g, ' ');
  }
  text = text.replace(/(autism|autistic|placenta accreta) spectrum|full[- ]spectrum|spectrum (disorders?|conditions?)/g, ' ');
  // Other non-telecoms senses (Dec 2026, from the live Questions feed):
  // "dietary fibre", ANPR camera "network coverage", and "telephone
  // numbers" listed among someone's personal contact details.
  text = text.replace(/dietary fib(re|er)|fib(re|er) (intake|consumption|content|diets?)|high(er)?[- ]fib(re|er)/g, ' ');
  text = text.replace(/fib(re|er)-based|(glass|synthetic|textile|mixed)[- ]fib(re|er)s?|fib(re|er) fpv/g, ' ');
  if (/\b(nutrition|diets?|dietary|bowel|food)\b/.test(text)) text = text.replace(/fib(re|er)s?\b(?! broadband| optic| network)/g, ' ');
  if (/\banpr\b|number plate|\bcctv\b|cameras?\b/.test(text)) text = text.replace(/network coverage/g, ' ');
  if (/e-?mail address|home address|contact details/.test(text)) text = text.replace(/telephone numbers?/g, ' ');
  if (/\b(theft|thefts|stolen|robbery|children|social media)\b/.test(text)) {
    text = text.replace(/mobile (?:phones?|telephones?)/g, ' ');
  }
  const tightened = new Set(Object.keys(PQ_TIGHTENED_TERMS));

  const freeMatch = KEYWORDS.some(kw => {
    const lower = kw.toLowerCase();
    return !tightened.has(lower) && hasTerm(text, lower);
  });
  if (freeMatch) return true;

  for (const kw of KEYWORDS) {
    const lower = kw.toLowerCase();
    if (!tightened.has(lower) || !hasTerm(text, lower)) continue;

    const compounds = PQ_TIGHTENED_TERMS[lower];
    if (compounds) {
      if (compounds.some(phrase => hasTerm(text, phrase))) return true;
    } else {
      // Ofcom questions about online safety or broadcasting don't count
      // (same exclusion as debates and committee events).
      if (lower === 'ofcom' && ONLINE_SAFETY_OR_BROADCASTING.test(text)) continue;
      const corroborated = KEYWORDS.some(other => {
        const otherLower = other.toLowerCase();
        return otherLower !== lower && !PQ_NOT_CORROBORATING.has(otherLower) && hasTerm(text, otherLower);
      });
      if (corroborated) return true;
    }
  }
  return false;
}

// ── UKSA relevance filter ────────────────────────────────────────────────────
//
// A separate function layered on top of matchesKeyword() — NOT a change
// to matchesKeyword() itself, which is untouched and still used as-is
// for DCMS/DBIST/Ofcom. UKSA's remit is much broader than those three
// (climate/planetary science, defense, general space commerce, with
// telecoms/connectivity as one narrow slice), so bare "satellite" and
// "infrastructure" are noisy in the same way they were on the
// Parliamentary side: confirmed via real-data investigation that only
// 2 of 7 keyword-matched UKSA items were genuinely telecoms-relevant,
// the other 5 being Earth-observation climate grants, orbital-object
// licensing regulation, small-satellite research funding, and satellite
// defense/security. Reuses PQ_TIGHTENED_TERMS.satellite and
// .infrastructure directly (same compound lists already tested and
// proven on the Politics tracker) rather than maintaining a second,
// UKSA-specific list that could drift out of sync.
const UKSA_TIGHTENED_TERMS = {
  satellite:      PQ_TIGHTENED_TERMS.satellite,
  infrastructure: PQ_TIGHTENED_TERMS.infrastructure,
  // Dec 2026: same phrase-only rule as the other Policy sources (e.g. "Space
  // Cluster Network Programme" matched on "network").
  network:        PQ_TIGHTENED_TERMS.network,
  rollout:        [],
};

function matchesUKSARelevance(item) {
  const text = (item.title + ' ' + item.context).toLowerCase();
  const tightened = new Set(Object.keys(UKSA_TIGHTENED_TERMS));

  const freeMatch = KEYWORDS.some(kw => {
    const lower = kw.toLowerCase();
    return !tightened.has(lower) && hasTerm(text, lower);
  });
  if (freeMatch) return true;

  for (const kw of KEYWORDS) {
    const lower = kw.toLowerCase();
    if (!tightened.has(lower) || !hasTerm(text, lower)) continue;
    if (UKSA_TIGHTENED_TERMS[lower].some(phrase => hasTerm(text, phrase))) return true;
  }
  return false;
}

// Single dispatch point: UKSA items get the tightened filter above,
// every other group keeps using plain matchesKeyword() unchanged. Call
// sites that may see items from any SOURCES group (Latest Publications,
// Open Consultations, the main Policy feed and its Load More) should use
// this rather than calling matchesKeyword() directly.
function matchesItemRelevance(item) {
  if (isHiddenItem(item)) return false;
  return item.source === 'UKSA' ? matchesUKSARelevance(item) : matchesKeyword(item);
}

// ── Hidden items ──────────────────────────────────────────────────────────────
// One-off items hidden by hand on either tracker, by URL: see
// js/hidden-items.js (HIDDEN_ITEMS). Hansard debates can also be hidden
// by ID in EXCLUDED_DEBATES.
let hiddenUrls = null;
function isHiddenItem(item) {
  if (!hiddenUrls) {
    hiddenUrls = new Set((typeof HIDDEN_ITEMS !== 'undefined' ? HIDDEN_ITEMS : []).map(h => h.url));
  }
  return hiddenUrls.has(item.url);
}

// ── Statements made in both Houses ──────────────────────────────────────────
// A written statement is usually laid in both Houses on the same day with
// the same title. Show it once: the Commons copy, labelled "Commons and
// Lords". Pairs are matched on date + title.
function mergeStatementPairs(items) {
  const key = i => i.date + '|' + i.title.trim().toLowerCase();
  const commons = new Map(items
    .filter(i => i.contentType === 'statement' && i.house === 'Commons')
    .map(i => [key(i), i]));
  const lordsWithPair = new Set(items
    .filter(i => i.contentType === 'statement' && i.house === 'Lords' && commons.has(key(i)))
    .map(key));
  return items
    .filter(i => !(i.contentType === 'statement' && i.house === 'Lords' && lordsWithPair.has(key(i))))
    .map(i => (i.contentType === 'statement' && i.house === 'Commons' && lordsWithPair.has(key(i)))
      ? { ...i, house: 'Commons and Lords' } : i);
}

// ── Parliamentary Business (Sitting Status + Debates & Committees) ─────────────
//
// Separate data source from Questions/Statements — Parliament's "What's on"
// (Calendar) API, whatson-api.parliament.uk. Confirmed via direct
// investigation: CORS open, forward-looking (schedule data, not Hansard
// history). The nonsitting endpoint has no date-range limit; the events
// endpoint enforces a hard ~30-day max range per request (confirmed
// empirically — a 30-day window succeeds, 44 days fails with a 400).
const WHATSON_API_BASE = 'https://whatson-api.parliament.uk/calendar';

// ── Sitting status ───────────────────────────────────────────────────────────

// Only CategoryCode "2" (Recess) counts toward sitting/recess status — the
// same nonsitting feed also includes "Non-sitting Friday" and "Bank
// Holiday" entries, which would make the widget claim "recess" every
// routine constituency Friday if included.
const RECESS_CATEGORY_CODE = '2';

async function fetchSittingStatus() {
  const today = new Date();
  const past = new Date(today);   past.setDate(past.getDate() - 60);
  const future = new Date(today); future.setDate(future.getDate() + 200);
  const fmt = d => d.toISOString().slice(0, 10);

  const url = `${WHATSON_API_BASE}/events/nonsitting.json?startDate=${fmt(past)}&endDate=${fmt(future)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const todayStr = fmt(today);
  const recesses = data.filter(e => e.CategoryCode === RECESS_CATEGORY_CODE);

  function statusForHouse(house) {
    const houseRecesses = recesses
      .filter(r => r.House === house)
      .sort((a, b) => a.StartDate.localeCompare(b.StartDate));

    const current = houseRecesses.find(r =>
      r.StartDate.slice(0, 10) <= todayStr && todayStr <= r.EndDate.slice(0, 10)
    );
    if (current) {
      return { house, sitting: false, date: current.EndDate.slice(0, 10) };
    }

    const next = houseRecesses.find(r => r.StartDate.slice(0, 10) > todayStr);
    return { house, sitting: true, date: next ? next.StartDate.slice(0, 10) : null };
  }

  return [statusForHouse('Commons'), statusForHouse('Lords')];
}

// ── Upcoming Debates & Committees ────────────────────────────────────────────
//
// Investigation found that generic KEYWORDS searchTerm queries against this
// API return nothing — committee/inquiry names are short, formal titles
// that rarely contain prose-oriented keywords like "broadband", unlike
// PQ/WS answer text (confirmed: zero matches across 6 months for every
// term tried, despite the search mechanism itself working correctly).
// So instead of searching, the whole 30-day calendar is downloaded once
// and matchesPQRelevance() is applied to every committee evidence session
// and every item of chamber business in it.
//
// History: until Dec 2026 committee sessions came only from a curated list
// of four committees (Commons Science, Innovation and Technology; Lords
// Science and Technology; Lords Communications and Digital; Commons
// Business and Trade). Tested against real calendar data for 1 Sept – 11
// Dec 2026: those four held 30 sessions with zero relevant hits, while all
// 53 committees' 350 sessions gave exactly 3 hits, all genuine (Scottish
// Affairs Committee, "Connectivity in Scotland: Digital connectivity") and
// no false positives — so the curated list was dropped.
const COMMITTEE_EVENTS_WINDOW_DAYS = 30;

// VERIFICATION STATUS: as of 2026-09-12, this pipeline has only been
// confirmed correctly REJECTING real scheduled sessions (e.g. "Machinery
// of government changes", "The Online Safety Act: implementation and
// impact" — both genuinely off-topic) — it has not yet been observed
// producing a genuine positive hit that actually renders in the browser.
// The relevance logic itself (matchesPQRelevance/PQ_TIGHTENED_TERMS) is
// the same one already proven extensively on Questions/Statements, so
// this was shipped without waiting for a positive example, which may be
// rare given how narrow this tracker's telecoms scope is relative to
// these committees' full remits. If you're reading this after a
// telecoms-relevant committee session has actually appeared, check it
// rendered correctly (URL, house colouring, meta line) and remove this
// comment — that's the still-outstanding verification.
function mapCommitteeEventToItem(e) {
  const committeeName = (e.Committee && e.Committee.Description) || '';
  const inquiry = e.Committee && e.Committee.Inquiries && e.Committee.Inquiries.length
    ? e.Committee.Inquiries.map(i => i.Description).join('; ')
    : '';
  return {
    id:        'CTE:' + e.Id,
    house:     e.House,
    committee: committeeName,
    date:      (e.StartDate || '').slice(0, 10),
    title:     inquiry || committeeName || 'Committee session',
    // SummarisedDetails contains literal "\n" text, not real line breaks.
    context:   (e.SummarisedDetails || '').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim(),
    url:       e.Committee && e.Committee.Id
      ? `https://committees.parliament.uk/committee/${e.Committee.Id}/`
      : 'https://committees.parliament.uk/',
  };
}

// KNOWN GAP: this only ever surfaces upcoming evidence sessions and
// chamber business — it does NOT surface committee report PUBLICATIONS
// (whatson-api has a separate "Publication of Report" category, and a
// real example — a Public Accounts Committee report on Ofcom's broadband
// regulation, 11 Sept 2026 — had no calendar event at all). Catching
// report publications would need a separate content type/fetcher — see
// the "Reports" investigation notes for the Politics tracker.
async function fetchUpcomingCommitteeEvents() {
  const today = new Date();
  const end = new Date(today);
  end.setDate(end.getDate() + COMMITTEE_EVENTS_WINDOW_DAYS);
  const fmt = d => d.toISOString().slice(0, 10);

  // One request for the whole calendar (both Houses, all committees).
  // If it fails, the build script logs it and writes an empty section.
  const res = await fetch(`${WHATSON_API_BASE}/events/list.json?startDate=${fmt(today)}&endDate=${fmt(end)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const events = (await res.json()).filter(e => !e.CancelledDate);

  const items = [
    // Committee evidence sessions, any committee. Category is either
    // "Oral evidence" or "Oral evidence, Private discussion".
    ...events
      .filter(e => (e.Category || '').startsWith('Oral evidence') && e.Committee)
      .map(mapCommitteeEventToItem),
    // Chamber business: debates, questions and statements (see below).
    ...events
      .filter(e => CHAMBER_TYPES.has(e.Type) && CHAMBER_CATEGORIES.has(e.Category))
      .map(mapChamberEventToItem),
  ];

  const relevant = items.filter(item => isAlwaysIncludedQuestions(item) || matchesEventRelevance(item));
  relevant.sort((a, b) => a.date.localeCompare(b.date)); // ascending — nearest upcoming first
  return relevant;
}

// ── Chamber business (debates, questions, statements) ─────────────────────────
//
// Events from the same whatson-api calendar download as committee
// sessions, kept only if they are chamber business in one of the
// categories below. Relevance is then decided by
// matchesPQRelevance() on the event's title, same as committee sessions.
// Bills are deliberately left out (Bills to Watch covers them), as are
// private meetings, statutory instrument committees and rising times.
const CHAMBER_TYPES = new Set(['Main Chamber', 'Westminster Hall', 'Grand Committee']);
const CHAMBER_CATEGORIES = new Set([
  'Westminster Hall debate',
  'Debate', 'Short debate', 'General debate', 'Adjournment',
  'Backbench Business', 'Opposition Day Debate',
  'Oral questions', 'Urgent question', 'Urgent Question Repeat', 'Private Notice Question',
  'Ministerial statement', 'Statement',
]);

// Relevance for debates and committee sessions (upcoming and past): the
// same filter as Questions/Statements, plus one extra rule — an event with
// "Ofcom" in its title counts on its own (e.g. "The work of Ofcom", DCMS
// Committee), unless it is purely about online safety or broadcasting
// (e.g. "Ofcom's register of categorised services and the Online Safety
// Act") with no other telecoms term. Questions/Statements deliberately
// keep the stricter rule (Ofcom plus another telecoms word): tested
// Sept–Dec 2026, Ofcom alone would add ~40 questions, ~24 of them online
// safety/broadcasting.
const ONLINE_SAFETY_OR_BROADCASTING = /online safety|social media|impartiality|protection of children|children's codes|categorised services|harmful content|illegal content|age verification|age assurance|video-sharing|\bbbc\b|broadcast|channel 4|\bs4c\b|television|\btv\b|\bradio\b|public service media|newspapers?|media plurality|plurality|public interest test|news publishers?|video-on-demand/;

function matchesEventRelevance(item) {
  if (matchesPQRelevance(item)) return true;
  if (!/ofcom/i.test(item.title)) return false;
  const text = (item.title + ' ' + item.context).toLowerCase();
  return !ONLINE_SAFETY_OR_BROADCASTING.test(text);
}

// Departmental oral questions for the departments that hold telecoms
// policy are always shown, whatever their title — the calendar only gives
// the department name (e.g. "Digital, Culture, Media and Sport (including
// Topical Questions)"), so the relevance filter would never match them.
// Matched by the start of the title, so the bracketed part can vary.
const ALWAYS_INCLUDED_QUESTIONS = [
  'Digital, Culture, Media and Sport',
  'Business, Innovation, Science and Trade',
];

function isAlwaysIncludedQuestions(item) {
  return item.category === 'Oral questions' &&
    ALWAYS_INCLUDED_QUESTIONS.some(dept => item.title.startsWith(dept));
}

function mapChamberEventToItem(e) {
  const clean = str => (str || '').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
  const members = (e.Members || []).map(m => m.Name).join(', ');
  return {
    id:        'CHB:' + e.Id,
    house:     e.House,
    category:  e.Category,
    committee: members,              // shown at the end of the meta line
    date:      (e.StartDate || '').slice(0, 10),
    title:     clean(e.Description) || e.Category,
    context:   '',
    url:       `https://whatson.parliament.uk/event/cal${e.Id}`,
  };
}
