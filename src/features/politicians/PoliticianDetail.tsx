"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RecordStatusTag } from "@/components/ui/status-tag";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { deriveNeedsAttention } from "@/services/politicians/politicianOverview";
import { isVerified } from "@/services/politicians/recordVerification";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import { ProfileEditor } from "./ProfileEditor";
import { PromisesEditor } from "./PromisesEditor";
import { PositionsEditor } from "./PositionsEditor";
import { TimelineEditor } from "./TimelineEditor";
import { ChannelsEditor } from "./ChannelsEditor";
import { AiPopulateDialog } from "./AiPopulateDialog";
import {
  IDENTITY_SECTIONS,
  POLITICIAN_DETAIL,
  RECORD_SECTIONS,
  type SectionEntry,
} from "./politicianDetailMessages";

// The admin politician detail SHELL (§4.3, Figma PD1–PD20 + canvas FIX+). Read-only: it renders the agreed
// grouped IA — Overview · Identity & career · Stances & record — over the record the server page resolved by
// slug. The Overview is live (its needs-attention strip is derived from the record by the pure
// politicianOverview service; this component only maps kinds to copy and lays them out). Every per-section
// editor, the Sources right-rail and the History log are later PRs, so each section renders an honest
// "not yet available" placeholder rather than a fake control (§5 "unavailable, not blank"; never offer an
// action the screen cannot perform). The Tabs primitive (Radix) carries the tablist/keyboard/aria contract
// (universal-accessibility-wcag). Colour via semantic tokens only; markers are word-labelled, not colour-only.

const titleLarge =
  "text-[length:var(--md-title-large-size)] font-medium leading-[var(--md-title-large-line)] tracking-[var(--md-title-large-tracking)]";
const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

function SectionPlaceholderCard({ section }: { section: SectionEntry }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className={titleMedium}>{section.label}</CardTitle>
        <CardDescription>{section.summary}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className={cn(bodySmall, "text-muted-foreground")}>
          {POLITICIAN_DETAIL.sectionNotYetAvailable}
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * A nested set of sub-sections under a primary tab (Identity & career / Stances & record). Sections that have a
 * built editor render it; the rest still show the honest "not yet available" placeholder. The Profile editor
 * (§4.4) is the first such editor — it needs the record to seed its fields, so the record is passed in.
 */
function SectionGroup({
  sections,
  groupLabel,
  record,
}: {
  sections: readonly SectionEntry[];
  groupLabel: string;
  record?: PoliticianRecord;
}) {
  return (
    <Tabs defaultValue={sections[0].key} className="gap-6">
      <TabsList aria-label={groupLabel} className="overflow-x-auto border-b border-border">
        {sections.map((s) => (
          <TabsTrigger key={s.key} value={s.key}>
            {s.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((s) => (
        <TabsContent key={s.key} value={s.key}>
          {s.key === "profile" && record ? (
            <ProfileEditor record={record} />
          ) : s.key === "timeline" && record ? (
            <TimelineEditor record={record} />
          ) : s.key === "channels" && record ? (
            <ChannelsEditor record={record} />
          ) : s.key === "promises" && record ? (
            <PromisesEditor record={record} />
          ) : s.key === "positions" && record ? (
            <PositionsEditor record={record} />
          ) : (
            <SectionPlaceholderCard section={s} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function NeedsAttention({ record }: { record: PoliticianRecord }) {
  const items = deriveNeedsAttention(record);
  const { overview } = POLITICIAN_DETAIL;

  return (
    <section aria-labelledby="needs-attention-heading" className="flex flex-col gap-3">
      <h2 id="needs-attention-heading" className={cn(titleMedium, "text-foreground")}>
        {overview.needsAttentionHeading}
      </h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground">{overview.nothingToAttend}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.kind}
              className="rounded-[8px] border border-border bg-card px-3 py-2 text-foreground"
            >
              {item.kind === "missing_fields"
                ? overview.missingFields(item.fields ?? [])
                : overview.attention[item.kind]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PoliticianDetail({ record }: { record: PoliticianRecord }) {
  const { overview } = POLITICIAN_DETAIL;
  const location = record.lga ? `${record.lga}, ${record.state}` : record.state;

  return (
    <section aria-label={POLITICIAN_DETAIL.regionLabel(record.fullName)} className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Button asChild variant="ghost" size="sm" className="w-fit -ml-2 text-muted-foreground">
          <Link href="/politicians">
            <ArrowLeft size={18} aria-hidden="true" />
            {POLITICIAN_DETAIL.backToList}
          </Link>
        </Button>

        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={cn(titleLarge, "text-foreground")}>{record.fullName}</h1>
            <RecordStatusTag status={record.status} />
          </div>
          <p className="text-muted-foreground">
            {record.office} · {record.partyAbbreviation} ({record.partyName}) · {location}
          </p>
          <p className={cn(bodySmall, "flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground")}>
            <span>{isVerified(record.verifiedAt) ? POLITICIAN_DETAIL.verified : POLITICIAN_DETAIL.notVerified}</span>
            <span>
              {record.publishedAt ? POLITICIAN_DETAIL.published : POLITICIAN_DETAIL.notPublished}
            </span>
            <span>
              {POLITICIAN_DETAIL.lastChecked}:{" "}
              {record.lastCheckedAt ?? POLITICIAN_DETAIL.unavailable}
            </span>
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <AiPopulateDialog record={record} />
          </div>
        </header>
      </div>

      <Tabs defaultValue="overview" className="gap-6">
        <TabsList aria-label="Record sections" className="overflow-x-auto border-b border-border">
          <TabsTrigger value="overview">{POLITICIAN_DETAIL.tabs.overview}</TabsTrigger>
          <TabsTrigger value="identity">{POLITICIAN_DETAIL.tabs.identity}</TabsTrigger>
          <TabsTrigger value="record">{POLITICIAN_DETAIL.tabs.record}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-8">
          <NeedsAttention record={record} />

          <section aria-labelledby="reader-flags-heading" className="flex flex-col gap-3">
            <h2 id="reader-flags-heading" className={cn(titleMedium, "text-foreground")}>
              {overview.readerFlagsHeading}
            </h2>
            <p className="text-muted-foreground">{overview.readerFlagsNote}</p>
          </section>

          <section aria-labelledby="sections-heading" className="flex flex-col gap-3">
            <h2 id="sections-heading" className={cn(titleMedium, "text-foreground")}>
              {overview.sectionsHeading}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[...IDENTITY_SECTIONS, ...RECORD_SECTIONS].map((s) => (
                <SectionPlaceholderCard key={s.key} section={s} />
              ))}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="identity">
          <SectionGroup
            sections={IDENTITY_SECTIONS}
            groupLabel={POLITICIAN_DETAIL.tabs.identity}
            record={record}
          />
        </TabsContent>

        <TabsContent value="record">
          <SectionGroup
            sections={RECORD_SECTIONS}
            groupLabel={POLITICIAN_DETAIL.tabs.record}
            record={record}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
