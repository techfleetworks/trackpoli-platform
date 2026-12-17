"use client";

import * as React from "react";
import { CircleCheck, AlertTriangle, Ban } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RecordStatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/utils";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import {
  derivePublishChecklist,
  publishRecord,
  type Publisher,
  type PublishResult,
  type PublishWarningKey,
} from "@/services/politicians/publishWorkspace";
import { errorSentence } from "./recordErrorMessages";
import { PUBLISH_WORKSPACE, PUBLISH_BLOCK_COPY, PUBLISH_WARNING_COPY } from "./publishWorkspaceMessages";

// The publish workspace (§1, ADR-0066 G3). A queue of VERIFIED records on the left; the selected record's
// pre-publish checklist (hard blocks + warnings to acknowledge) + the Publish action on the right. Every RULE
// (the verified gate, the blocks, the warning-acknowledge gate, the version check, publisher identity) lives
// in the publishWorkspace service it depends down onto. The result is HONEST: the write path is Phase 2, so
// the panel says the decision was recorded but the record is NOT yet live. The §8.4 `error` arm is mapped to a
// sentence via the shared code→sentence table (ADR-0069) — the browser never sees a raw code.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";
const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";

function PublishPanel({ record, publisher }: { record: PoliticianRecord; publisher: Publisher }) {
  const checklist = React.useMemo(() => derivePublishChecklist(record), [record]);
  const [acknowledged, setAcknowledged] = React.useState<ReadonlySet<PublishWarningKey>>(new Set());
  const [result, setResult] = React.useState<PublishResult | null>(null);
  // An unexpected thrown failure is tracked separately from the typed PublishResult: an exception is not a
  // known §8.4 outcome, so it is shown as a neutral sentence rather than coerced into a specific (wrong) code.
  const [threw, setThrew] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const allWarningsAcknowledged = checklist.warnings.every((w) => acknowledged.has(w));
  const publishReady = checklist.blocks.length === 0 && allWarningsAcknowledged;

  function toggleWarning(key: PublishWarningKey, checked: boolean) {
    setResult(null);
    setThrew(false);
    setAcknowledged((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function publish() {
    setPending(true);
    setResult(null);
    setThrew(false);
    try {
      const outcome = await publishRecord(record, {
        slug: record.slug,
        publisher,
        acknowledgedWarnings: [...acknowledged],
      });
      setResult(outcome);
    } catch {
      // An unexpected throw is not a known §8.4 outcome — show a neutral sentence, never a specific code.
      setThrew(true);
    } finally {
      setPending(false);
    }
  }

  const resultText = threw
    ? PUBLISH_WORKSPACE.result.unexpected
    : result === null
      ? null
      : result.status === "write-path-pending"
        ? PUBLISH_WORKSPACE.result.pending
        : result.status === "version_conflict"
          ? PUBLISH_WORKSPACE.result.conflict
          : result.status === "invalid"
            ? PUBLISH_WORKSPACE.result.invalidPublisher
            : errorSentence(result.code);
  const resultIsError = threw || (result !== null && result.status !== "write-path-pending");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={cn(titleMedium, "text-foreground")}>{record.fullName}</h3>
          <RecordStatusTag status={record.status} />
        </div>
        <p className={cn(bodySmall, "text-muted-foreground")}>
          {record.office} · {record.partyAbbreviation} · {record.lga ? `${record.lga}, ${record.state}` : record.state}
        </p>
        <p className={cn(bodySmall, "text-muted-foreground")}>{PUBLISH_WORKSPACE.publishingAs(publisher.name)}</p>
      </div>

      <section aria-labelledby="publish-blocks" className="flex flex-col gap-2">
        <h4 id="publish-blocks" className={cn(bodySmall, "font-medium text-foreground")}>
          {PUBLISH_WORKSPACE.blocksHeading}
        </h4>
        {checklist.blocks.length === 0 ? (
          <p className={cn(bodySmall, "flex items-center gap-2 text-muted-foreground")}>
            <CircleCheck size={16} aria-hidden="true" className="text-foreground" />
            {PUBLISH_WORKSPACE.noBlocks}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {checklist.blocks.map((key) => (
              <li
                key={key}
                className={cn(bodySmall, "flex items-start gap-2 rounded-[8px] border border-destructive p-3 text-destructive")}
              >
                <Ban size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>{PUBLISH_BLOCK_COPY[key]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {checklist.warnings.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className={cn(bodySmall, "font-medium text-foreground")}>{PUBLISH_WORKSPACE.warningsHeading}</legend>
          <p className={cn(bodySmall, "text-muted-foreground")}>{PUBLISH_WORKSPACE.warningsNote}</p>
          {checklist.warnings.map((key) => {
            const copy = PUBLISH_WARNING_COPY[key];
            const id = `publish-warning-${key}`;
            return (
              <div key={key} className="flex items-start gap-3 rounded-[8px] border border-border p-3">
                <Checkbox
                  id={id}
                  checked={acknowledged.has(key)}
                  onCheckedChange={(c) => toggleWarning(key, c === true)}
                  className="mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle size={16} aria-hidden="true" className="text-destructive" />
                    <Label htmlFor={id}>{copy.label}</Label>
                  </div>
                  <p className={cn(bodySmall, "text-muted-foreground")}>{copy.description}</p>
                </div>
              </div>
            );
          })}
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button onClick={publish} disabled={pending || !publishReady}>
          {PUBLISH_WORKSPACE.publish}
        </Button>
        {!publishReady ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{PUBLISH_WORKSPACE.publishDisabledHint}</p>
        ) : null}
      </div>

      {resultText ? (
        <p
          role={resultIsError ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            bodySmall,
            "rounded-[8px] border p-3",
            resultIsError ? "border-destructive text-destructive" : "border-border bg-secondary text-secondary-foreground",
          )}
        >
          {resultText}
        </p>
      ) : null}
    </div>
  );
}

export function PublishWorkspace({
  records,
  publisher,
}: {
  records: readonly PoliticianRecord[];
  publisher: Publisher;
}) {
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(records[0]?.slug ?? null);
  const selected = records.find((r) => r.slug === selectedSlug) ?? null;

  return (
    <section aria-label={PUBLISH_WORKSPACE.title} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className={cn(titleMedium, "text-2xl text-foreground")}>{PUBLISH_WORKSPACE.title}</h1>
        <p className="text-muted-foreground">{PUBLISH_WORKSPACE.intro}</p>
      </div>

      {records.length === 0 ? (
        <p className={cn(bodySmall, "rounded-[8px] border border-border bg-card p-6 text-muted-foreground")}>
          {PUBLISH_WORKSPACE.empty}
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <nav aria-label={PUBLISH_WORKSPACE.queueHeading} className="flex flex-col gap-2">
            <h2 className={cn(bodySmall, "font-medium text-foreground")}>
              {PUBLISH_WORKSPACE.queueHeading} ({records.length})
            </h2>
            <ul className="flex flex-col gap-1">
              {records.map((r) => (
                <li key={r.slug}>
                  <button
                    type="button"
                    onClick={() => setSelectedSlug(r.slug)}
                    aria-current={r.slug === selectedSlug ? "true" : undefined}
                    className={cn(
                      "w-full rounded-[8px] border border-border p-3 text-left outline-none",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                      r.slug === selectedSlug ? "bg-secondary text-secondary-foreground" : "bg-card hover:bg-muted",
                    )}
                  >
                    <span className="block font-medium text-foreground">{r.fullName}</span>
                    <span className={cn(bodySmall, "block text-muted-foreground")}>{r.office}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="rounded-[8px] border border-border bg-card p-4">
            {selected ? (
              <PublishPanel key={selected.slug} record={selected} publisher={publisher} />
            ) : (
              <p className={cn(bodySmall, "text-muted-foreground")}>{PUBLISH_WORKSPACE.pickPrompt}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
