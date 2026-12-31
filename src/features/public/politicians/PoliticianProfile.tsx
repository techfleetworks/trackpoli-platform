import Link from "next/link";
import { ArrowLeft, BadgeCheck, Info, Flag } from "lucide-react";

import type {
  PublicChannel,
  PublicPolitician,
  PublicPosition,
  PublicPromise,
  PublicTimelineEvent,
} from "@/services/politicians/publicProfileTypes";
import { BottomNav } from "@/features/public/BottomNav";
import { ProfileSection } from "./ProfileSection";
import { SourceCite } from "./SourceCite";
import {
  channelKindCopy,
  factOpinionCopy,
  outcomeCopy,
  profileCopy,
  sourceStatusCopy,
  timelineKindCopy,
} from "./publicPoliticianMessages";

// The public politician profile (Phase 3 / ADR-0065, Figma 1156:3452). A single Wikipedia-style page: a
// fixed hero (never collapsed) over sibling, collapsed-by-default accordion sections. Presentation only —
// every fact and its ordering come from the published projection (getPublishedPolitician), so this
// component re-implements no rule and reads no draft data. Server component: the native-<details>
// accordions need no client JavaScript (low-bandwidth, ADR-0065). Colour via semantic tokens only; every
// trust signal (source status, promise outcome, fact/opinion, verified channel, worth-checking) is spelled
// out in words, never colour alone (WCAG 1.4.1).

const chip =
  "inline-flex items-center gap-1 rounded-[8px] px-2 py-0.5 text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)]";

function metaLine(p: PublicPolitician): string {
  return [p.partyAbbreviation, p.office].filter(Boolean).join(" · ");
}

function PromiseItem({ promise }: { promise: PublicPromise }) {
  return (
    <li className="border-t border-input py-3 first:border-t-0">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className={chip + " bg-secondary font-medium text-secondary-foreground"}>
          {outcomeCopy[promise.outcome]}
        </span>
        <span className={chip + " text-muted-foreground"}>
          {factOpinionCopy[promise.factOrOpinion]}
        </span>
      </div>
      <p className="text-foreground">{promise.text}</p>
      <SourceCite source={promise.source} />
    </li>
  );
}

function PositionItem({ position }: { position: PublicPosition }) {
  return (
    <li className="border-t border-input py-3 first:border-t-0">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className="font-heading font-semibold text-foreground">{position.topic}</span>
        <span className={chip + " text-muted-foreground"}>
          {factOpinionCopy[position.factOrOpinion]}
        </span>
      </div>
      <p className="text-foreground">{position.stance}</p>
      <SourceCite source={position.source} />
    </li>
  );
}

function TimelineItem({ event }: { event: PublicTimelineEvent }) {
  // `kind` is the single source of both the type label and the "worth checking" state (ADR-0065): a
  // worth-checking item gets the flagged chip; every other kind gets a plain type label. Either way the
  // classification is conveyed in words, never colour alone (WCAG 1.4.1).
  const worthChecking = event.kind === "worth_checking";
  return (
    <li className="border-t border-input py-3 first:border-t-0">
      <div className="flex items-baseline gap-3">
        <span className="shrink-0 font-heading text-[length:var(--md-label-large-size)] font-semibold tabular-nums text-foreground">
          {event.year}
        </span>
        <div className="min-w-0 flex-1">
          {worthChecking ? (
            <span className={chip + " mb-1 bg-muted text-foreground"}>
              <Flag size={13} aria-hidden="true" />
              {timelineKindCopy.worth_checking}
            </span>
          ) : (
            <span className="mb-1 block text-[length:var(--md-body-small-size)] font-medium text-muted-foreground">
              {timelineKindCopy[event.kind]}
            </span>
          )}
          <p className="text-foreground">{event.label}</p>
          {event.source ? <SourceCite source={event.source} /> : null}
        </div>
      </div>
    </li>
  );
}

function ChannelItem({ channel }: { channel: PublicChannel }) {
  const external = /^https?:\/\//.test(channel.url);
  return (
    <li className="border-t border-input py-2 first:border-t-0">
      <a
        href={channel.url}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="inline-flex items-center gap-2 text-primary underline decoration-from-font underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="text-muted-foreground">{channelKindCopy[channel.kind]}:</span>
        {channel.label}
        {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
      </a>
      {channel.verified ? (
        <span className={chip + " ml-2 text-muted-foreground"}>
          <BadgeCheck size={13} aria-hidden="true" />
          {profileCopy.verifiedChannel}
        </span>
      ) : null}
    </li>
  );
}

export function PoliticianProfile({ politician }: { politician: PublicPolitician }) {
  const status = sourceStatusCopy[politician.sourceStatus];
  const verified = politician.sourceStatus === "verified";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* App bar */}
      <header className="flex items-center gap-1 bg-primary px-2 py-3 text-primary-foreground">
        <Link
          href="/app/politicians"
          aria-label={profileCopy.back}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-primary-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
        >
          <ArrowLeft size={24} aria-hidden="true" />
        </Link>
        <span className="font-heading font-semibold">Representative</span>
      </header>

      <div className="flex flex-1 flex-col overflow-y-auto">
        {/* Hero — always visible, never collapsed */}
        <section className="flex flex-col gap-2 px-4 pt-5 pb-4">
          <h1 className="font-heading text-[length:var(--text-h3)]! leading-[var(--leading-h3)]! font-bold text-foreground">
            {politician.fullName}
          </h1>
          <p className="text-muted-foreground">{metaLine(politician)}</p>
          <p className="text-[length:var(--md-body-small-size)] text-muted-foreground">
            {politician.partyName} · {politician.constituency}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span
              className={
                chip +
                (verified
                  ? " bg-secondary text-secondary-foreground"
                  : " bg-muted text-foreground")
              }
            >
              {verified ? (
                <BadgeCheck size={14} aria-hidden="true" />
              ) : (
                <Info size={14} aria-hidden="true" />
              )}
              {status.label}
            </span>
            <span className="text-[length:var(--md-body-small-size)] text-muted-foreground">
              {profileCopy.lastChecked(politician.lastCheckedAt)}
            </span>
          </div>
          <p className="sr-only">{status.hint}</p>
        </section>

        {/* Accordion sections */}
        <div className="border-t border-input">
          <ProfileSection title={profileCopy.sections.about} defaultOpen>
            <p className="text-foreground">{politician.bioShort}</p>
            {politician.bioFull ? (
              <details className="group mt-2">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-primary underline decoration-from-font underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">{profileCopy.readMore}</span>
                  <span className="hidden group-open:inline">{profileCopy.readLess}</span>
                </summary>
                <p className="mt-2 text-foreground">{politician.bioFull}</p>
              </details>
            ) : null}
          </ProfileSection>

          <ProfileSection title={profileCopy.sections.promises} count={politician.promises.length}>
            {politician.promises.length === 0 ? (
              <p className="text-muted-foreground">{profileCopy.empty.promises}</p>
            ) : (
              <ul>
                {politician.promises.map((promise) => (
                  <PromiseItem key={promise.id} promise={promise} />
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection
            title={profileCopy.sections.positions}
            count={politician.positions.length}
          >
            {politician.positions.length === 0 ? (
              <p className="text-muted-foreground">{profileCopy.empty.positions}</p>
            ) : (
              <ul>
                {politician.positions.map((position) => (
                  <PositionItem key={position.id} position={position} />
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection
            title={profileCopy.sections.timeline}
            count={politician.timeline.length}
          >
            {politician.timeline.length === 0 ? (
              <p className="text-muted-foreground">{profileCopy.empty.timeline}</p>
            ) : (
              <ul>
                {politician.timeline.map((event) => (
                  <TimelineItem key={event.id} event={event} />
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection title={profileCopy.sections.channels} count={politician.channels.length}>
            {politician.channels.length === 0 ? (
              <p className="text-muted-foreground">{profileCopy.empty.channels}</p>
            ) : (
              <ul>
                {politician.channels.map((channel) => (
                  <ChannelItem key={channel.url} channel={channel} />
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection title={profileCopy.sections.sources}>
            <p className="text-muted-foreground">{profileCopy.sourcesMethodology}</p>
          </ProfileSection>
        </div>
      </div>

      <BottomNav active="reps" />
    </div>
  );
}
