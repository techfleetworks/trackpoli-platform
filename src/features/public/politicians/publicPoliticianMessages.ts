import type {
  ChannelKind,
  PoliticianSourceStatus,
  PromiseOutcome,
  TimelineEventKind,
} from "@/services/politicians/publicProfileTypes";

// Plain-language copy for the public politician surface (ADR-0065). Copy is a UX concern and lives in the
// feature layer, never in the pure service (dependency points features -> services). One voice for the
// directory, the profile hero, the accordion sections and the trust labels, so the wording is consistent
// and translatable in one place (usability-ux-universal-design: plain language). Labels report *source
// status*, never a verdict that a claim is true.

export const directoryCopy = {
  title: "Representatives",
  subtitle: "Nigeria's politicians, with a source for every fact.",
  searchLabel: "Search representatives by name, office or constituency",
  searchPlaceholder: "Search name, office or constituency",
  count: (n: number) => `${n} ${n === 1 ? "representative" : "representatives"}`,
  empty: (term: string) =>
    `No representatives match “${term}”. Try a different name, office or constituency.`,
} as const;

export const sourceStatusCopy: Record<
  PoliticianSourceStatus,
  { label: string; hint: string }
> = {
  verified: {
    label: "Verified source",
    hint: "A cited source has been checked for this record.",
  },
  update_pending: {
    label: "Update pending",
    hint: "Published, with a source refresh outstanding.",
  },
};

export const outcomeCopy: Record<PromiseOutcome, string> = {
  kept: "Kept",
  in_progress: "In progress",
  stalled: "Stalled",
  broken: "Broken",
  unrated: "Not yet assessed",
};

export const factOpinionCopy = {
  fact: "Record",
  opinion: "Characterisation",
} as const;

// Timeline-event kind labels. `worth_checking` is the single source of the calm Tier-3 marker (no
// separate boolean); the component renders it as the flagged "Worth checking" chip, the rest as a plain
// type label (ADR-0065).
export const timelineKindCopy: Record<TimelineEventKind, string> = {
  office_won: "Elected",
  office_lost: "Lost election",
  office_held: "Office held",
  party_change: "Party change",
  worth_checking: "Worth checking",
};

export const channelKindCopy: Record<ChannelKind, string> = {
  website: "Website",
  social: "Social",
  office: "Office",
  email: "Email",
  phone: "Phone",
};

export const profileCopy = {
  back: "Back to representatives",
  lastChecked: (iso: string) => `Last checked ${iso}`,
  readMore: "Read more",
  readLess: "Show less",
  sections: {
    about: "About",
    promises: "Promises",
    positions: "Where they stand",
    timeline: "Political timeline",
    channels: "Ways to reach them",
    sources: "Sources & how we check",
  },
  empty: {
    promises: "No tracked promises published yet.",
    positions: "No published positions yet.",
    timeline: "No timeline events published yet.",
    channels: "No official channels published yet.",
  },
  sourcePrefix: "Source:",
  verifiedChannel: "Verified",
  sourcesMethodology:
    "Every fact on this page links to a source. Labels report the state of the source, not a judgement that a claim is true. Items marked “Worth checking” are allegations or unresolved matters, shown with their outcome where known — never as a verdict.",
} as const;
