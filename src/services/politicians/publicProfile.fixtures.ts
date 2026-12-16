import type { PublicPolitician } from "./publicProfileTypes";

// Fixture stand-in for the Supabase *published* politician view (Phase 3 / ADR-0065). When that view
// lands, the public reader reads it instead and this file is deleted; the PublicPolitician type is the
// contract that keeps the profile UI unchanged.
//
// IMPORTANT — these politicians are INVENTED EXAMPLES, not real people. Names, offices, parties, promises,
// positions, timelines, channels and dates are fictional display data chosen to exercise the profile's
// sections and states. They deliberately do NOT name real public figures, so the fixture asserts no
// unverified claim about any real person (CLAUDE.md neutrality/source-tracing). The source URLs point at
// example.org, not real documents. In production an admin publishes real, sourced records; nothing here
// ships as fact.
//
// This projection is PUBLISHED-ONLY by construction: it contains only the records an admin has published
// (ADR-0051 `published` status). The admin fixtures carry non-published people (draft, awaiting_review,
// verified-but-held, needs_correction, rejected); none of them appear here, which is exactly why a public
// reader cannot reach them (ADR-0065). Party abbreviations reference the real INEC-registered parties in
// ../parties (public record); only the *people* are fictional.
export const PUBLIC_POLITICIAN_FIXTURES: readonly PublicPolitician[] = [
  {
    slug: "amara-okonkwo",
    fullName: "Amara Okonkwo",
    office: "Senator, Anambra Central",
    level: "federal",
    constituency: "Anambra Central",
    state: "Anambra",
    partyAbbreviation: "LP",
    partyName: "Labour Party",
    sourceStatus: "verified",
    lastCheckedAt: "2026-11-28",
    publishedAt: "2026-10-02",
    bioShort:
      "Amara Okonkwo is a senator representing Anambra Central, first elected in 2023. She chairs the Senate Committee on Health.",
    bioFull:
      "Before the Senate she served two terms in the Anambra State House of Assembly and worked as a public-health administrator. Her stated priorities are primary healthcare funding and constituency transparency.",
    promises: [
      {
        id: "p1",
        text: "Build and equip ten primary healthcare centres across Anambra Central by 2027.",
        outcome: "in_progress",
        factOrOpinion: "fact",
        source: {
          label: "Campaign manifesto, 2023",
          url: "https://example.org/sources/okonkwo-manifesto-2023",
          publisher: "Okonkwo Campaign",
          date: "2023-01-18",
        },
      },
      {
        id: "p2",
        text: "Publish a quarterly constituency-spending report.",
        outcome: "kept",
        factOrOpinion: "fact",
        source: {
          label: "Q3 2026 constituency report",
          url: "https://example.org/sources/okonkwo-q3-2026",
          publisher: "Senate Constituency Office",
          date: "2026-10-01",
        },
      },
      {
        id: "p3",
        text: "Sponsor a bill to ring-fence 15% of the state budget for health.",
        outcome: "stalled",
        factOrOpinion: "fact",
        source: {
          label: "Order Paper, 12 Mar 2026",
          url: "https://example.org/sources/senate-order-paper-2026-03-12",
          publisher: "National Assembly",
          date: "2026-03-12",
        },
      },
    ],
    positions: [
      {
        id: "s1",
        topic: "Primary healthcare funding",
        stance: "Supports ring-fencing a fixed share of the state budget for primary healthcare.",
        factOrOpinion: "fact",
        source: {
          label: "Plenary remarks, 12 Mar 2026",
          url: "https://example.org/sources/okonkwo-plenary-2026-03-12",
          publisher: "National Assembly",
          date: "2026-03-12",
        },
      },
      {
        id: "s2",
        topic: "Constituency transparency",
        stance: "Favours mandatory quarterly reporting of constituency-project spending.",
        factOrOpinion: "opinion",
        source: {
          label: "Interview, Anambra Today",
          url: "https://example.org/sources/okonkwo-interview-2026",
          publisher: "Anambra Today",
          date: "2026-05-04",
        },
      },
    ],
    timeline: [
      {
        id: "t1",
        year: 2023,
        kind: "office_won",
        label: "Elected Senator, Anambra Central.",
        source: {
          label: "INEC declared results, 2023",
          url: "https://example.org/sources/inec-2023-anambra-central",
          publisher: "INEC",
          date: "2023-03-01",
        },
      },
      {
        id: "t2",
        year: 2022,
        kind: "party_change",
        label: "Joined the Labour Party from the PDP.",
        source: {
          label: "Party affiliation notice, 2022",
          url: "https://example.org/sources/okonkwo-party-2022",
          publisher: "Labour Party",
          date: "2022-07-11",
        },
      },
      {
        id: "t3",
        year: 2015,
        kind: "office_held",
        label: "Member, Anambra State House of Assembly (2015–2023).",
        source: {
          label: "State Assembly record",
          url: "https://example.org/sources/anambra-assembly-okonkwo",
          publisher: "Anambra State House of Assembly",
        },
      },
    ],
    channels: [
      {
        kind: "website",
        label: "Official website",
        url: "https://example.org/okonkwo",
        verified: true,
      },
      {
        kind: "office",
        label: "Constituency office, Awka",
        url: "https://example.org/okonkwo/office",
        verified: true,
      },
    ],
  },
  {
    slug: "bello-danjuma",
    fullName: "Bello Danjuma",
    office: "Governor, Kano State",
    level: "state",
    constituency: "Kano State",
    state: "Kano",
    partyAbbreviation: "NNPP",
    partyName: "New Nigeria Peoples Party",
    sourceStatus: "update_pending",
    lastCheckedAt: "2026-09-15",
    publishedAt: "2026-08-20",
    bioShort:
      "Bello Danjuma is the Governor of Kano State, in office since 2023. His administration's stated focus is basic education and water supply.",
    // No bioFull: the short bio is the whole published bio for this record (tests the no-"Read more" path).
    promises: [
      {
        id: "p1",
        text: "Recruit 5,000 teachers for public primary schools.",
        outcome: "in_progress",
        factOrOpinion: "fact",
        source: {
          label: "Inauguration address, 2023",
          url: "https://example.org/sources/danjuma-inauguration-2023",
          publisher: "Kano State Government",
          date: "2023-05-29",
        },
      },
      {
        id: "p2",
        text: "Complete the stalled Kano city water-supply scheme.",
        outcome: "unrated",
        factOrOpinion: "fact",
        source: {
          label: "State budget speech, 2026",
          url: "https://example.org/sources/kano-budget-2026",
          publisher: "Kano State Government",
          date: "2026-01-20",
        },
      },
    ],
    positions: [
      {
        id: "s1",
        topic: "Basic education",
        stance: "Prioritises free, compulsory basic education funded from the state budget.",
        factOrOpinion: "fact",
        source: {
          label: "Education policy brief, 2024",
          url: "https://example.org/sources/kano-education-2024",
          publisher: "Kano State Ministry of Education",
          date: "2024-02-15",
        },
      },
    ],
    timeline: [
      {
        id: "t1",
        year: 2023,
        kind: "office_won",
        label: "Elected Governor, Kano State.",
        source: {
          label: "INEC declared results, 2023",
          url: "https://example.org/sources/inec-2023-kano",
          publisher: "INEC",
          date: "2023-03-18",
        },
      },
      {
        id: "t2",
        year: 2023,
        kind: "worth_checking",
        label:
          "An election petition was filed and later dismissed by the tribunal; the result stood.",
        source: {
          label: "Tribunal ruling, 2023",
          url: "https://example.org/sources/kano-tribunal-2023",
          publisher: "Election Petition Tribunal",
          date: "2023-09-20",
        },
      },
    ],
    channels: [
      {
        kind: "website",
        label: "Kano State Government",
        url: "https://example.org/kano-gov",
        verified: true,
      },
      {
        kind: "social",
        label: "@kanostategov",
        url: "https://example.org/kanostategov",
        verified: false,
      },
    ],
  },
];
