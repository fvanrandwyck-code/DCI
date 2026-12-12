// ── Homepage: "Latest" combined feed + "Coming up" ─────────────────────────────
//
// LATEST mixes everything that has already happened, newest first:
//   Policy   — gov.uk items (every SOURCES group in dci-data.js, fetched live) plus
//              the manual Ofcom entries, filtered like the Policy tracker
//   Politics — written questions, statements, past debates, committee
//              reports and government responses, from the pre-built
//              data/politics-data.json (refreshed by a GitHub Action)
//
// COVERAGE RULE: gov.uk returns 50 items per department per request, and the
// busiest departments fill 50 within a few days (Dec 2026: DBIST's first page
// only reached back 3 days, Ofcom's eight months). Merging first pages as-is
// would show older items from quiet departments while silently missing
// same-day items from busy ones. So the combined feed only shows items newer
// than `policyFloor()` — the newest "oldest date fetched so far" across every
// department that still has more pages — and fetches deeper pages (only for
// the department setting that floor) whenever more items are needed.
//
// COMING UP shows forward-looking items only: open consultations closing
// soonest, the next upcoming debates and committee sessions, and Bills to
// Watch status lines.

const LATEST_PAGE_SIZE = 15;
const COMING_UP_LIMIT  = 3;
const POLITICS_DATA_URL = 'data/politics-data.json';
const BILLS_DATA_URL    = 'data/bills-data.json';

let policyOrgs     = [];    // [{ groupId, org, start, exhausted, oldest }]
let policyPool     = new Map(); // url → item (relevant Policy items, deduped)
let policyFailed   = false;
let politicsPool   = [];    // Politics items (already relevance-filtered at build time)
let politicsFailed = false;
let latestFilter   = 'all'; // 'all' | 'policy' | 'politics'
let latestShown    = LATEST_PAGE_SIZE;

// ── Policy data (live from gov.uk, paged per department) ─────────────────────

async function fetchPolicyPage(state) {
  const { items, rawCount, total } = await fetchOrgSlug(state.groupId, state.org, state.start);
  state.start += rawCount;
  state.exhausted = rawCount < PAGE_SIZE || state.start >= total;
  const dates = items.map(i => i.date).filter(Boolean).sort();
  if (dates.length) state.oldest = dates[0];
  for (const item of items) {
    if (!policyPool.has(item.url) && matchesItemRelevance(item)) policyPool.set(item.url, item);
  }
}

// Items dated after this are complete for every department; '' = no limit.
function policyFloor() {
  return policyOrgs
    .filter(s => !s.exhausted)
    .reduce((floor, s) => (s.oldest > floor ? s.oldest : floor), '');
}

async function loadPolicyFirstPages() {
  policyOrgs = [];
  for (const [groupId, group] of Object.entries(SOURCES)) {
    for (const org of group.orgs) policyOrgs.push({ groupId, org, start: 0, exhausted: false, oldest: '' });
  }
  const results = await Promise.allSettled(policyOrgs.map(fetchPolicyPage));
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.warn(`[DCI] ${policyOrgs[i].org.tag} fetch failed:`, r.reason);
      policyOrgs[i].exhausted = true; // don't let one failed department block the feed
    }
  });
  if (results.every(r => r.status === 'rejected')) policyFailed = true;
  for (const item of getManualItems()) {
    if (!policyPool.has(item.url) && matchesItemRelevance(item)) policyPool.set(item.url, item);
  }
}

// ── Combined feed ─────────────────────────────────────────────────────────────

function latestCandidates(filter) {
  const policy   = [...policyPool.values()].map(i => ({ ...i, kind: 'policy' }));
  const politics = politicsPool.map(i => ({ ...i, kind: 'politics' }));
  // Politics data is complete back to July 2024, so the coverage floor only
  // matters when Policy items are part of the view.
  const floor = filter === 'politics' ? '' : policyFloor();
  const pool = filter === 'policy' ? policy : filter === 'politics' ? politics : [...policy, ...politics];
  return pool
    .filter(i => !floor || i.date > floor)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// Fetch deeper gov.uk pages until `count` items are visible (or nothing is left).
async function ensureLatestItems(count) {
  if (latestFilter === 'politics') return;
  for (let guard = 0; guard < 25 && latestCandidates(latestFilter).length < count; guard++) {
    const floor = policyFloor();
    const next = policyOrgs.find(s => !s.exhausted && s.oldest === floor);
    if (!next) break;
    try {
      await fetchPolicyPage(next);
    } catch (err) {
      console.warn(`[DCI] ${next.org.tag} load more failed:`, err);
      next.exhausted = true;
    }
  }
}

function kindTagHtml(kind) {
  return kind === 'policy'
    ? '<span class="kind-tag kind-policy">Policy</span>'
    : '<span class="kind-tag kind-politics">Politics</span>';
}

function politicsTypeLabel(item) {
  if (item.contentType === 'report') return item.isResponse ? 'Government response' : 'Report';
  return { statement: 'Statement', debate: 'Debate', bill: 'Bill introduced' }[item.contentType] || 'Question';
}

function renderLatestItemHtml(item) {
  if (item.kind === 'policy') {
    return `
    <article class="feed-item home-item">
      <p class="feed-item-meta">
        ${kindTagHtml('policy')}
        <span class="source-tag">${escapeHtml(item.label)}</span>
        ${item.type ? `<span class="type-tag">${escapeHtml(item.type)}</span>` : ''}
        <span>${formatDate(item.date)}</span>
      </p>
      <h3><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></h3>
    </article>`;
  }
  const { html: headline, className } = buildPoliticsHeadline(item);
  const h3Class = (item.contentType === 'debate' || item.contentType === 'report' || item.contentType === 'bill') ? pqHouseClass(item.house) : className;
  return `
    <article class="feed-item home-item">
      <p class="feed-item-meta">
        ${kindTagHtml('politics')}
        <span class="source-tag">${escapeHtml(item.house)}</span>
        <span class="type-tag">${politicsTypeLabel(item)}</span>
        <span>${formatDate(item.date)}</span>
        ${item.label ? `<span>${escapeHtml(item.label)}</span>` : ''}
      </p>
      <h3 class="${h3Class}"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${headline}</a></h3>
    </article>`;
}

function renderLatest() {
  const container = document.getElementById('latest-feed');
  const items = latestCandidates(latestFilter);
  const shown = items.slice(0, latestShown);

  const failedMsg = latestFilter === 'policy' && policyFailed ? 'Policy data unavailable.'
    : latestFilter === 'politics' && politicsFailed ? 'Parliamentary data unavailable.'
    : null;

  container.innerHTML = shown.length === 0
    ? `<p class="no-results">${failedMsg || 'No telecoms-relevant items for this filter.'}</p>`
    : shown.map(renderLatestItemHtml).join('');

  const moreAvailable = items.length > latestShown ||
    (latestFilter !== 'politics' && policyOrgs.some(s => !s.exhausted));
  document.getElementById('load-more-btn').style.display = moreAvailable && shown.length > 0 ? '' : 'none';
}

async function filterLatest(filter, buttonEl) {
  latestFilter = filter;
  latestShown = LATEST_PAGE_SIZE;
  document.querySelectorAll('.home-latest .source-filters button').forEach(btn => {
    btn.classList.toggle('active', btn === buttonEl);
  });
  renderLatest();
  await ensureLatestItems(latestShown);
  renderLatest();
}

async function loadMoreLatest() {
  const btn = document.getElementById('load-more-btn');
  btn.disabled = true;
  latestShown += LATEST_PAGE_SIZE;
  await ensureLatestItems(latestShown);
  renderLatest();
  btn.disabled = false;
}

// ── Coming up ─────────────────────────────────────────────────────────────────

async function renderComingConsultations() {
  const container = document.getElementById('coming-consultations');
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const open = (await fetchOpenConsultationsItems())
      .filter(item => item.deadline && new Date(item.deadline) > today && matchesItemRelevance(item))
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, COMING_UP_LIMIT);
    container.innerHTML = open.length === 0
      ? '<p class="no-results">No open telecoms consultations or calls for evidence at the moment.</p>'
      : open.map(item => `
        <article class="feed-item home-item">
          <p class="feed-item-meta"><span class="source-tag">${escapeHtml(item.label)}</span><span class="type-tag">${escapeHtml(item.type)}</span></p>
          <h3><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></h3>
          ${renderDeadlineBar(item)}
        </article>`).join('');
  } catch (err) {
    console.warn('[DCI] Open consultations fetch failed:', err);
    container.innerHTML = '<p class="no-results">Policy data unavailable.</p>';
  }
}

function renderComingEvents(events) {
  const container = document.getElementById('coming-events');
  const next = (events || []).slice(0, COMING_UP_LIMIT);
  container.innerHTML = next.length === 0
    ? '<p class="no-results">No telecoms-relevant debates or committee sessions scheduled in the next 30 days.</p>'
    : next.map(item => {
        const meta = [escapeHtml(item.house), escapeHtml(item.category || 'Committee'), formatDate(item.date), escapeHtml(item.committee)]
          .filter(Boolean).join(' | ');
        return `
        <article class="feed-item home-item">
          <h3 class="${pqHouseClass(item.house)}"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></h3>
          <p class="feed-item-meta">${meta}</p>
        </article>`;
      }).join('');
}

async function renderComingBills() {
  const container = document.getElementById('coming-bills');
  let fetched = [];
  try {
    const res = await fetch(BILLS_DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    fetched = (await res.json()).bills || [];
  } catch (err) {
    console.warn('[DCI] Bills data fetch failed:', err);
  }
  const byId = new Map(fetched.map(b => [b.billId, b]));
  const bills = (typeof MANUAL_BILLS !== 'undefined' ? MANUAL_BILLS : []).map(entry =>
    byId.get(entry.billId) || { billId: entry.billId, status: 'unavailable', title: `Bill ${entry.billId}`,
      url: `https://bills.parliament.uk/bills/${entry.billId}` });
  container.innerHTML = bills.length === 0
    ? '<p class="no-results">No bills currently being tracked.</p>'
    : bills.map(bill => `
      <article class="feed-item home-item">
        <h3 class="${pqHouseClass(bill.currentHouse)}"><a href="${escapeHtml(bill.url)}" target="_blank" rel="noopener">${escapeHtml(bill.title)}</a></h3>
        <p class="feed-item-meta">${escapeHtml(buildBillStatusLine(bill))}</p>
      </article>`).join('');
}

// ── Init ───────────────────────────────────────────────────────────────────────

async function init() {
  // Everything starts at once; each part renders as soon as its own data arrives.
  const politicsPromise = fetch(POLITICS_DATA_URL)
    .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
    .then(data => {
      politicsPool = [...(data.items || []), ...(data.debates || []), ...(data.reports || []), ...(data.bills || [])]
        .filter(item => !isHiddenItem(item));
      renderComingEvents(data.committeeEvents);
    })
    .catch(err => {
      console.warn('[DCI] Politics data fetch failed:', err);
      politicsFailed = true;
      document.getElementById('coming-events').innerHTML = '<p class="no-results">Parliamentary data unavailable.</p>';
    });

  renderComingConsultations();
  renderComingBills();

  await Promise.all([politicsPromise, loadPolicyFirstPages()]);
  await ensureLatestItems(latestShown);
  renderLatest();
}

init();
