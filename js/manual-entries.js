// ── Manual Tracker Entries ─────────────────────────────────────────────────────
//
// Add Ofcom items here that appear on ofcom.org.uk but won't be captured
// by the automated gov.uk source — enforcement decisions, consultation
// launches, spectrum decisions, and press releases.
//
// These entries merge into the main feed alongside automated items and
// are sorted by date with everything else. They are not shown separately.
//
// ── HOW TO ADD A NEW ENTRY ─────────────────────────────────────────────────────
//
//   1. Copy the object below (from the opening { to the closing },)
//   2. Paste it inside the MANUAL_ENTRIES array, before the closing ]
//   3. Fill in all five fields and save
//   4. Commit and push — the entry will appear in the Tracker immediately
//
// ── FIELDS ─────────────────────────────────────────────────────────────────────
//
//   source   — always 'Ofcom' (renders as "Ofcom" in the feed)
//   type     — use one of the nine values below (must match exactly, case-sensitive)
//   date     — publication date, YYYY-MM-DD format
//   title    — the item headline, as it appears on Ofcom's site
//   context  — 1–2 sentences of your own context: what it is and why it matters
//              for operators/investors. This is the value-add over the raw headline.
//   url      — direct link to the item on ofcom.org.uk
//   deadline — (optional) response deadline, YYYY-MM-DD format
//              Only needed for 'Consultation' and 'Call for evidence' entries.
//              Renders a colour-coded progress bar showing time elapsed vs deadline.
//
// ── VALID TYPE VALUES ──────────────────────────────────────────────────────────
//
//   'Call for evidence'  — formal calls for evidence (distinct from consultations)
//   'Consultation'       — open consultations, and consultation outcomes
//   'Decision'           — formal regulatory or enforcement decisions
//   'Guidance'           — guidance documents and regulatory requirements
//   'Notice'             — regulatory notices, including provisional rulings
//   'Policy paper'       — policy papers, white papers, green papers
//   'Press release'      — press releases, news items, speeches, correspondence
//   'Report'             — research reports, independent reviews, annual reports
//   'Statistics'         — statistical publications and data releases
//
// ── EXAMPLE ────────────────────────────────────────────────────────────────────
//
//   {
//     source:   'Ofcom',
//     type:     'Consultation',
//     date:     '2026-08-15',
//     deadline: '2026-10-15',
//     title:    'Ofcom opens consultation on wholesale broadband pricing: Openreach charge controls 2027–2031',
//     context:  'Four-year charge control review covering leased lines and physical infrastructure access. Key input for operators whose commercial models depend on Openreach wholesale pricing — decisions expected Q1 2027.',
//     url:      'https://www.ofcom.org.uk/consultations-and-statements/category-1/wholesale-broadband-pricing',
//   },
//
// ───────────────────────────────────────────────────────────────────────────────

const MANUAL_ENTRIES = [
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-07-08',
    title:   'Ofcom fines Virgin Media £28m for repeatedly preventing customers from cancelling contracts',
    context: 'One of Ofcom\'s larger recent enforcement actions against an operator, targeting conduct that obstructs switching -- directly relevant to how Ofcom polices contract and retention practices across the industry.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/switching-provider/ofcom-fines-virgin-media-28m-for-repeatedly-preventing-customers-from-cancelling-contracts',
  },
  {
    source:  'Ofcom',
    type:    'Guidance',
    date:    '2026-07-15',
    title:   'New rules to thwart text message scammers and protect consumers and businesses',
    context: 'New regulatory requirements on how operators must handle and filter scam SMS traffic -- an operational compliance obligation landing directly on telecoms providers, not just a consumer-advice update.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/scam-calls-and-messages/new-rules-to-thwart-text-message-scammers-and-protect-consumers-and-businesses',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-07-16',
    title:   'Protection for prisons, power stations and airports against hostile drones',
    context: 'A spectrum-policy decision enabling counter-drone technology at sensitive sites -- relevant to the spectrum-management side of digital infrastructure policy, even though the framing is security-led.',
    url:     'https://www.ofcom.org.uk/spectrum/innovative-use-of-spectrum/protection-for-prisons-power-stations-and-airports-against-hostile-drones',
  },
  {
    source:  'Ofcom',
    type:    'Statistics',
    date:    '2026-07-23',
    title:   'Ofcom: Telecoms and pay-TV complaints fall to record low',
    context: 'Ofcom\'s regular industry complaints benchmark -- a standard reference point for how operators are performing on service quality, often cited in wider debates about competition and regulation.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/service-quality/ofcom-telecoms-and-pay-tv-complaints-fall-to-record-low',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-07-28',
    title:   'Ofcom proposes to block new Openreach commercial offer to protect fair competition and keep long-term prices low',
    context: 'The first time Ofcom has moved to block a commercial offer from Openreach — provisionally ruling that steep discounts targeted at new full-fibre customers could undermine altnets\' ability to compete. Ofcom published its final statement on 28 September — see the separate entry.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/ofcom-proposes-to-block-new-openreach-commercial-offer-to-protect-fair-competition-and-keep-long-term-prices-low',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-09-09',
    title:   'Statement: Approach to the copper retirement second threshold calculation',
    context: 'Sets out Ofcom\'s decision to allow Openreach to exclude premises from the ultrafast coverage requirement it must meet before the charge control on copper-based services is disapplied where FTTP is available.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/consultations/category-2-6-weeks/consultation-approach-to-the-copper-retirement-second-threshold-calculation/main-documents/statement-approach-to-the-copper-retirement-second-threshold-calculation.pdf',
  },
  {
    source:  'Ofcom',
    type:    'Consultation',
    date:    '2026-09-01',
    title:   'Call for input on UK preparations for WRC-27',
    context: 'Seeks views on issues for the World Radiocommunication Conference (Shanghai, late 2027) — includes satellite spectrum issues and future mobile broadband spectrum requirements.',
    url:     'https://www.ofcom.org.uk/spectrum/frequencies/call-for-input-on-uk-preparations-for-wrc-27',
  },
  {
    source:  'Ofcom',
    type:    'Consultation',
    date:    '2026-06-16',
    title:   'Consultation: Satellite spectrum access for aeronautical and maritime uses',
    context: 'Proposes making more spectrum available for Earth Stations in Motion (ESIM) uplink to support satellite connectivity for UK ships and aircraft, aligned with ITU Radio Regulations.',
    url:     'https://www.ofcom.org.uk/spectrum/space-and-satellites/satellite-spectrum-uses-for-aeronautical-and-maritime-uses',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-09-09',
    title:   'UK connectivity: the next chapter',
    context: 'Speech by Natalie Black at Connected Britain 2026 on the direction of UK telecoms connectivity policy.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/speech-by-natalie-black-at-connected-britain-2026',
  },
  {
    source:  'Ofcom',
    type:    'Statistics',
    date:    '2026-09-12',
    title:   'Around 3.5 million Brits hit switch amidst cost-of-living concerns',
    context: 'Published alongside the launch of Ofcom\'s new Consumer Hub (ofcom.org.uk/onyourside), offering money-saving tips and tools for broadband, mobile and pay-TV customers. New research shows out-of-contract customers bundling services from the same provider could save over £100 a year by switching.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/switching-provider/around-3.5-million-brits-hit-switch-amidst-cost-of-living-concerns',
  },
  {
    source:  'Ofcom',
    type:    'Consultation',
    date:    '2026-09-11',
    title:   'Consultation: Future use of 2 GHz MSS',
    context: 'Ofcom\'s consultation on short-term authorisation for current licensees EchoStar and Viasat, and longer-term UK authorisation approaches for the 2 GHz MSS band. Page updated 11 September, after the original 18 August response deadline — likely movement toward a decision, though the exact change isn\'t visible to us (Ofcom\'s site blocks automated access).',
    url:     'https://www.ofcom.org.uk/spectrum/frequencies/future-use-of-2-ghz-mss',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-09-28',
    title:   'Statement: Openreach\'s proposed commercial offers',
    context: 'Ofcom\'s final decision following its July consultation: it is directing Openreach to withdraw its Incremental New to Openreach Customer Offer, and is not intervening on Openreach\'s other notified offers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/openreachs-proposed-commercial-offers',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-10-05',
    title:   'Advice for TalkTalk customers following BT acquisition announcement',
    context: 'Ofcom\'s response to the announced deal for BT Group to acquire TalkTalk Group: customers need do nothing differently, and Ofcom says it will monitor the transition and is in contact with BT about its expectations. A notable consolidation among UK broadband providers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/advice-for-talktalk-customers-following-acquisition-announcement',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-09-24',
    title:   'Ofcom launches investigations into whether two telecoms companies failed to prevent misuse of their phone numbers by scammers',
    context: 'Investigations into Vonage Business Limited and Voxbone SA under General Condition B1 (effective use of numbers and oversight of how they are used), part of Ofcom\'s enforcement programme on phone and text scams.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/ofcom-launches-investigations-into-whether-two-telecoms-companies-failed-to-prevent-misuse-of-their-phone-numbers-by-scammers',
  },
  {
    source:  'Ofcom',
    type:    'Report',
    date:    '2026-09-25',
    title:   'Consumers using AI to help manage their telecoms services, but human contact still valued',
    context: 'Ofcom research on how AI is changing customer experiences for phone, broadband and pay TV users: 53% of online adults used a generative AI tool or chatbot in the past year, but only 8% use AI for their telecoms services, and many still want access to a human.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/consumers-using-ai-to-help-manage-their-telecoms-services-but-human-contact-still-valued',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-10-02',
    title:   'Beware of \'job offer\' and missed call scams',
    context: 'Ofcom warns about automated \'job offer\' calls and missed-call scams, and notes it is investigating four telecoms providers over scam calls and messages and has made it harder to spoof UK landline numbers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/scam-calls-and-messages/beware-of-job-offer-and-missed-call-scams',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-21',
    title:   'Telecoms provider fined £437,500 for failing to prevent misuse of its phone numbers by scammers',
    context: 'Ofcom fined Tismi £437,500 (including a 30% discount for admitting liability) for breaching General Conditions B1.6, B1.8 and B1.9(c); about 366,000 sub-allocated numbers were exposed to potential misuse between at least November 2022 and January 2025. Ofcom also requires Tismi to evidence its due diligence and monitoring processes.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/telecoms-provider-fined-437500-for-failing-to-prevent-misuse-of-its-phone-numbers-by-scammers',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-20',
    title:   'Statement: Proposal to revoke Code Powers',
    context: 'Ofcom published its statement and issued 19 final directions revoking Electronic Communications Code powers: 12 companies asked to give up their powers and 7 have closed or been dissolved, so Ofcom considers them no longer providers of an electronic communications network or system.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/consultation-proposal-to-revoke-code-powers',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-10-19',
    title:   'Investigation into Grayshott Gigabit compliance with Funds for Meeting Liabilities requirements under the Electronic Communications Code (Conditions and Restrictions) Regulations 2003',
    context: 'Ofcom opened a case on 16 July 2026 to assess whether Grayshott Gigabit Limited, a Code Operator, failed to comply with Regulation 16, which requires an annual certificate and financial instrument showing it holds sufficient funds for specified liabilities, including removal of infrastructure if the operator enters administration. The investigation is open.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/investigation-into-grayshott-gigabit-compliance-with-funds-for-meeting-liabilities-requirements-under-the-ecc-2003',
  },
  {
    source:   'Ofcom',
    type:     'Consultation',
    date:     '2026-10-21',
    deadline: '2026-11-23',
    title:    'Consultation: Proposal to apply Code powers to Harrelli Communications Limited',
    context:  'Ofcom proposes to apply the Electronic Communications Code (Schedule 3A) to Harrelli Communications Limited by direction under section 107(6)(a) of the Communications Act 2003. Responses close at 5pm on 23 November 2026.',
    url:      'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/proposal-to-apply-code-powers-to-harrelli-communications-limited',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-23',
    title:   'Statement: Expanding spectrum access for satellite gateways',
    context: 'Ofcom will make up to 8 GHz of Q/V band spectrum available for satellite gateways in urban high-density areas (6% of UK landmass not covered by existing Q/V band licence products), following its March 2026 decision to make up to 10 GHz available across the rest of the country. Requests are assessed first come, first served, with additional Ministry of Defence coordination needed in 39.5-40.5 GHz and 50.4-51.4 GHz.',
    url:     'https://www.ofcom.org.uk/spectrum/space-and-satellites/expanding-spectrum-access-for-satellite-gateways',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-23',
    title:   'Statement: Satellite spectrum access for aeronautical and maritime uses',
    context: 'Ofcom decided to permit Earth Stations in Motion on UK ships and aircraft to use more Ku and Ka band uplink frequencies, including 12.75-13.25 GHz for GSO satellites and parts of 27.5-30 GHz for GSO and NGSO. The new frequencies are expected to be available from early 2027, and Earth Station Network licensees have until 14 December 2026 to make representations on the licence variation.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/consultations/200883---satellite-spectrum-uses-for-aeronautical-and-maritime-users/statement-satellite-spectrum-access-for-aeronautical-and-maritime-uses.pdf?v=426938',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-23',
    title:   'Statement: Review of UK Maritime Spectrum Licences',
    context: 'Ofcom decided to update maritime spectrum licences as the first phase of its maritime modernisation programme, including adding VDES channels for UK-registered vessels from early 2027 and ending authorisation of legacy MOB AIS devices from 1 January 2032. Ofcom plans a General Notice in November 2026 and a final variation decision on some licences in February 2027.',
    url:     'https://www.ofcom.org.uk/spectrum/radio-equipment/review-of-uk-maritime-spectrum-licences',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-12-01',
    title:   'More than eight in 10 homes in Wales can now get full-fibre broadband',
    context: 'Ofcom\'s Connected Nations 2026 findings show 1.3 million properties in Wales can now access full fibre, up from 1.1 million (78%) a year earlier, with rural coverage at 71%. Take-up among households with access is 57%, above the UK average of 51%.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/more-than-eight-in-10-homes-in-wales-can-now-get-full-fibre-broadband',
  },
  {
    source:  'Ofcom',
    type:    'Statistics',
    date:    '2026-10-26',
    title:   'Latest telecoms and pay-TV complaints revealed Q2 26',
    context: 'Complaints to Ofcom for April to June 2026 fell overall because of fewer pay-TV complaints, while broadband, landline and mobile complaints stayed the same. BT, EE, TalkTalk and Vodafone were the most complained-about broadband providers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/service-quality/latest-telecoms-and-pay-tv-complaints-revealed-q2-26',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-27',
    title:   'Statement: Promoting competition and investment in fibre networks - Hull Area Review 2026-31',
    context: 'Ofcom set out its decisions on regulating the fixed telecoms markets in the Hull Area for the five years from November 2026, aimed at promoting competition and investment. KCOM, which completed its full-fibre rollout in 2019, has kept a near monopoly at both wholesale and retail level.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/consultation-promoting-competition-and-investment-in-fibre-networks-hull-area-review-2026-31',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-30',
    title:   '1.4 GHz spectrum auction: statements and consultations',
    context: 'Ofcom published its decisions to make the auction regulations and related statutory instruments for the 1492–1517 MHz band, with process guidance and an Information Memorandum for bidders. Applications are expected to open in mid-January 2027 (not before 14 January) and the award to finish before the end of February 2027.',
    url:     'https://www.ofcom.org.uk/spectrum/innovative-use-of-spectrum/1.4-ghz-band-available-for-mobile',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-10-30',
    title:   'Statement: Upper 6 GHz licence exemption regulations update',
    context: 'Ofcom made regulations extending licence-exempt Wi-Fi access from 5925–6425 MHz to 5925–6585 MHz. They were made on 27 October and came into force on 10 November 2026.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/consultations/category-3-4-weeks/consultation-expanding-access-to-the-6-ghz-band-for-commercial-mobile-and-wi-fi-services/main-document/statement-upper-6-ghz-licence-exemption-regulations-update.pdf?v=427416',
  },
  {
    source:   'Ofcom',
    type:     'Consultation',
    date:     '2026-10-30',
    deadline: '2026-12-04',
    title:    'Consultation: Notice of proposals to make the Wireless Telegraphy (Licence Charges) (Amendment) Regulations 2027',
    context:  'Ofcom proposed regulations to put earlier spectrum fee decisions into effect, including moving non-geostationary satellite earth station licences from a flat cost-based fee to administered incentive pricing.',
    url:      'https://www.ofcom.org.uk/spectrum/radio-equipment/notice-of-proposals-to-make-the-wireless-telegraphy-licence-charges-amendment-regulations-2027',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-11-02',
    title:   'Statement: Proposal to apply Code powers to AE Technology Services IV UK Limited',
    context: 'Ofcom published its statement on its proposal to apply the Electronic Communications Code to AE Technology Services IV UK Limited. Code powers let an operator build and maintain infrastructure in streets without a specific street works licence.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/proposal-to-apply-code-powers-to-ae-technology-services-iv-uk-limited',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-11-17',
    title:   'Statement: Expanding access to the 6 GHz band - Our approach to future mobile use in high density areas and incumbent users',
    context: 'Ofcom confirmed 88 high-density areas for a future Upper 6 GHz mobile award, fully clear for deployment in 2032 with some mobile use possible from 2030, and does not expect mobile use elsewhere before 2035. It is starting to revoke 156 fixed links that are incompatible with mobile deployment in those areas.',
    url:     'https://www.ofcom.org.uk/spectrum/innovative-use-of-spectrum/expanding-access-to-the-6-ghz-band-approach-to-future-mobile-use-and-incumbent-users',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-11-23',
    title:   'How our consumer supervision work protects telecoms customers',
    context: 'A feature by Ofcom\'s Director of Consumers and Retail Markets on how Ofcom monitors providers\' treatment of customers as services come from a wider mix of providers and technologies.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/service-quality/how-our-consumer-supervision-work-protects-telecoms-customers',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-11-26',
    title:   'Avoid being Ho-Ho-Hoaxed: Five festive scams to watch out for',
    context: 'Ofcom warns about five common festive phone and text scams, including fake parcel delivery charges and bogus seasonal job offers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/scam-calls-and-messages/avoid-being-ho-ho-hoaxed-five-festive-scams-to-watch-out-for',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-12-01',
    title:   'Nine in 10 homes can now get gigabit broadband',
    context: 'Ofcom\'s Connected Nations 2026 report finds 90% of UK homes (27.7 million) can get gigabit-capable broadband, up from 87% a year earlier. UK-wide take-up of full fibre where available stands at 51%.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/nine-in-10-homes-can-now-get-gigabit-broadband',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-12-01',
    title:   'Full-fibre take-up in Scotland passes major milestone',
    context: '51% of Scottish premises with full-fibre access have taken it up, up from 43%. Gigabit broadband reaches 86% of homes, up from 81%.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/full-fibre-take-up-in-scotland-passes-major-milestone',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-12-01',
    title:   'Northern Ireland sets the pace on full-fibre rollout',
    context: 'About 96% of homes in Northern Ireland can get full fibre, the highest of any UK nation, with take-up around 67%. Around 1,400 premises still cannot get a fixed-line broadband service.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/northern-ireland-sets-the-pace-on-full-fibre-rollout',
  },
  {
    source:  'Ofcom',
    type:    'Press release',
    date:    '2026-12-01',
    title:   'Further findings from our latest look at the nation\'s connectivity',
    context: 'Average maximum download speeds rose 30% to 370 Mbit/s. As of July, 1.2 million residential landlines (around 8%) still used the legacy PSTN network.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/further-findings-from-our-latest-look-at-the-nations-connectivity',
  },
  {
    source:   'Ofcom',
    type:     'Consultation',
    date:     '2026-12-10',
    deadline: '2027-01-29',
    title:    'Consultation: Ofcom\'s Plan of Work 2027/28',
    context:  'Ofcom is consulting on its priorities for 2027/28, including its approach to AI in its sectors and proof-of-concept spectrum sandboxes.',
    url:      'https://www.ofcom.org.uk/about-ofcom/annual-reports-and-plans/consultation-ofcoms-plan-of-work-202728',
  },
  {
    source:   'Ofcom',
    type:     'Consultation',
    date:     '2026-12-11',
    deadline: '2027-02-05',
    title:    'Consultation: Shared Access licences for large deployments',
    context:  'Ofcom proposes two new Shared Access Campus licence classes for large, concentrated deployments in the 3.8–4.2 GHz band within a 3 km × 3 km area, with licences above the threshold charged at 20% of the existing fee. It is consulting on whether to define a large deployment by licence count and fees or by total spectrum.',
    url:      'https://www.ofcom.org.uk/spectrum/frequencies/consultation-shared-access-licences-for-large-deployments',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-11-04',
    title:   'Investigation into IX Wireless Limited\'s compliance with the Electronic Communications Code',
    context: 'Ofcom fined IX Wireless £7,500 after finding it failed, so far as reasonably practicable, to minimise the visual impact of 15m apparatus installed on a residential street in Rochdale in September 2023, in breach of the Electronic Communications Code regulations. A non-confidential version of the decision was published on 9 December 2026.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/investigation-into-ix-wireless-limiteds-compliance-with-the-electronic-communications-code',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-11-27',
    title:   'Investigation into Daisy\'s compliance with duties to assess telecoms security risks',
    context: 'Ofcom opened an investigation into Daisy Communications (trading as O2 Business) after it could not provide the annual written assessments of security risk required under the Electronic Communications (Security Measures) Regulations 2022 for 2024 and 2025. Opening an investigation does not mean Ofcom has concluded there was a breach.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/investigation-into-daisys-compliance-with-duties-to-assess-telecoms-security-risks',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-12-15',
    title:   'Investigation into Buzz Networks Ltd\'s compliance with the General Conditions',
    context: 'Ofcom opened an investigation into whether Buzz Networks complied with General Conditions B1.6, B1.8 and B1.9(c), over concerns that telephone numbers it holds are being, or have been, misused, including to facilitate scams. Ofcom has yet to assess whether there are reasonable grounds to believe the conditions have been breached.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/investigation-into-buzz-networks-ltd',
  },
  {
    source:  'Ofcom',
    type:    'Decision',
    date:    '2026-12-15',
    title:   'Statement: Proposal to apply Code powers to EXA Infrastructure UK Ltd',
    context: 'Ofcom published its statement on 15 December 2026, with a Direction granting Electronic Communications Code powers to EXA Infrastructure UK Ltd, following its 3 September 2026 proposal. Code powers let an operator build and maintain infrastructure on public streets without a specific street works licence and ask the Court to impose agreements for Code rights where it cannot agree them with a landowner or occupier.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/consultations/202920/direction-granting-code-powers-to-exa-infrastructure-uk-ltd.pdf',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-12-14',
    title:   '1.4 GHz Spectrum Auction: notice under regulation 4(3) and (4) of the Wireless Telegraphy (Licence Award) Regulations 2026',
    context: 'Ofcom\'s notice sets the application window for the 1.4 GHz (1492–1517 MHz) auction at 10:00 to 16:00 UK time on 14 January 2027, with a deposit of £1,000,000 payable by 23:59 UK time that day. The Regulations came into force on 14 December 2026, and application forms were updated on 15 December 2026.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/spectrum/1.4-ghz-auction/reg-43-and-44-notice-website-application-process.pdf',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-12-14',
    title:   'BT\'s compliance assurances for certain migration to IP processes: December 2026 update',
    context: 'BT confirmed in November 2026 that it had implemented the remaining improvements it committed to in Ofcom\'s assurances programme on protecting telecare customers during the move from analogue to digital landlines, including a point-of-order prompt for non-voluntary migrations, an Emergency Welfare restoration prompt and an updated Vulnerability Policy. Ofcom welcomed the improvements as strengthening protections for vulnerable customers.',
    url:     'https://www.ofcom.org.uk/phones-and-broadband/vulnerable-customers/BT-compliance-assurances-for-certain-migration-to-IP-processes',
  },
  {
    source:  'Ofcom',
    type:    'Notice',
    date:    '2026-12-16',
    title:   'Open letter to communications providers from Dame Melanie Dawes: Ofcom\'s response to BT\'s acquisition of TalkTalk Group',
    context: 'Responding to the Secretary of State clearing BT\'s acquisition of TalkTalk Group, Ofcom said it will hold BT and Openreach to their existing obligations, step up scrutiny of Openreach under its competition supervision programme, and monitor BT\'s new controls on altnets\' commercially sensitive information. It will also review competition in business markets where BT and PXC supply leased lines to other providers, engaging with industry from the new year.',
    url:     'https://www.ofcom.org.uk/siteassets/resources/documents/about-ofcom/public-correspondence/2026/open-letter-to-communications-providers-from-dame-melanie-dawes-ofcoms-response-to-bts-acquisition-of-talktalk-group-16-december-2026.pdf',
  },
];
