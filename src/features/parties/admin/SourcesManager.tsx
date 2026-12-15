"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, BadgeCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useSnackbar } from "@/components/ui/snackbar";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/formatDate";
import {
  SOURCE_STATUSES,
  SOURCE_STATUS_LABEL,
  type SourceRecord,
} from "@/services/parties/adminPartyTypes";
import { applyVerification, appendCorrection } from "@/services/parties/sourceVerification";
import { correctionInputSchema } from "@/services/parties/sourcesFormSchema";
import { saveSources } from "@/services/parties/saveSources";
import { SourceStatusTag } from "./AdminPartyBadges";
import { SOURCES_MANAGER } from "./messages";

// Sources & verification manager (Epic 1.5, ADR-0052). The deep-edit screen for one party's sources: edit
// each source's fields, mark it verified (stamps today's date + sets it official), and add corrections. The
// two editorial invariants — verification stamps, and an APPEND-ONLY correction trail — live in the pure
// service helpers (`applyVerification`, `appendCorrection`), so a component cannot drop or reorder the audit
// history. State is the sources array; Save validates the whole array through the shared `saveSources` seam
// (no persistence yet — ADR-0038). A correction note is validated at the edge before it is appended.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";
const toNullable = (v: string): string | null => (v.trim() === "" ? null : v);
const SOURCE_OPTIONS = SOURCE_STATUSES.map((v) => ({ value: v, label: SOURCE_STATUS_LABEL[v] }));

interface SourcesManagerProps {
  slug: string;
  partyName: string;
  initialSources: readonly SourceRecord[];
}

function newSource(): SourceRecord {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `src-${Date.now()}`,
    title: "",
    url: null,
    status: "needs-review",
    publicationDate: null,
    lastVerifiedDate: null,
    addedDate: new Date().toISOString(),
    correctionHistory: [],
  };
}

export function SourcesManager({ slug, partyName, initialSources }: SourcesManagerProps) {
  const router = useRouter();
  const { show } = useSnackbar();
  const [sources, setSources] = React.useState<SourceRecord[]>(() => initialSources.map((s) => ({ ...s })));
  const [saving, setSaving] = React.useState(false);

  const patch = React.useCallback((id: string, next: (s: SourceRecord) => SourceRecord) => {
    setSources((prev) => prev.map((s) => (s.id === id ? next(s) : s)));
  }, []);

  const onVerify = (source: SourceRecord) => {
    patch(source.id, (s) => applyVerification(s));
    show({ message: SOURCES_MANAGER.verifiedToast(source.title || "Source") });
  };

  const onAddCorrection = (id: string, note: string, by: string | null) => {
    patch(id, (s) => appendCorrection(s, { note, by }));
    show({ message: SOURCES_MANAGER.correctionAddedToast });
  };

  const onSave = async () => {
    setSaving(true);
    const result = await saveSources({ sources }, { slug });
    setSaving(false);
    if (result.ok) {
      show({ message: SOURCES_MANAGER.saved(partyName) });
      router.push(`/parties/${slug}/edit`);
      return;
    }
    show({ message: result.formError ?? SOURCES_MANAGER.formError, assertive: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className={cn(bodySmall, "text-muted-foreground")}>
        <Link href={`/parties/${slug}/edit`} className="underline-offset-4 hover:underline">
          {SOURCES_MANAGER.backToParty}
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-[length:var(--md-headline-medium-size)] font-normal leading-[var(--md-headline-medium-line)] text-foreground">
          {SOURCES_MANAGER.title(partyName)}
        </h1>
        <p className={cn(bodySmall, "text-muted-foreground")}>{SOURCES_MANAGER.intro}</p>
        <p className={cn(bodySmall, "rounded-[var(--md-shape-field)] border border-border bg-muted/40 p-3 text-muted-foreground")}>
          {SOURCES_MANAGER.draftNotice}
        </p>
      </header>

      {sources.length === 0 ? (
        <div className="rounded-[var(--md-shape-field)] border border-border bg-card p-6 text-center">
          <h2 className="text-[length:var(--md-title-medium-size)] font-medium text-foreground">
            {SOURCES_MANAGER.empty.title}
          </h2>
          <p className={cn(bodySmall, "mt-1 text-muted-foreground")}>{SOURCES_MANAGER.empty.body}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              onChange={(next) => patch(source.id, next)}
              onVerify={() => onVerify(source)}
              onAddCorrection={(note, by) => onAddCorrection(source.id, note, by)}
              onRemove={() => setSources((prev) => prev.filter((s) => s.id !== source.id))}
            />
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => setSources((p) => [...p, newSource()])}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {SOURCES_MANAGER.add}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={onSave} disabled={saving}>
          {saving ? SOURCES_MANAGER.save.pending : SOURCES_MANAGER.save.label}
        </Button>
        <Button asChild variant="outline">
          <Link href={`/parties/${slug}/edit`}>{SOURCES_MANAGER.cancel}</Link>
        </Button>
      </div>
    </div>
  );
}

function SourceCard({
  source,
  onChange,
  onVerify,
  onAddCorrection,
  onRemove,
}: {
  source: SourceRecord;
  onChange: (next: (s: SourceRecord) => SourceRecord) => void;
  onVerify: () => void;
  onAddCorrection: (note: string, by: string | null) => void;
  onRemove: () => void;
}) {
  const statusId = React.useId();
  return (
    <li className="flex flex-col gap-4 rounded-[var(--md-shape-field)] border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SourceStatusTag status={source.status} />
        <span className={cn(bodySmall, "text-muted-foreground")}>
          {source.lastVerifiedDate
            ? `Verified ${formatDate(source.lastVerifiedDate)}`
            : SOURCES_MANAGER.neverVerified}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label={SOURCES_MANAGER.titleLabel}
          value={source.title}
          onChange={(e) => onChange((s) => ({ ...s, title: e.target.value }))}
        />
        <FormField
          label={SOURCES_MANAGER.urlLabel}
          value={source.url ?? ""}
          onChange={(e) => onChange((s) => ({ ...s, url: toNullable(e.target.value) }))}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={statusId}>{SOURCES_MANAGER.statusLabel}</Label>
          <Select
            value={source.status}
            onValueChange={(v) => onChange((s) => ({ ...s, status: v as SourceRecord["status"] }))}
          >
            <SelectTrigger id={statusId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SOURCE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <FormField
          label={SOURCES_MANAGER.publishedLabel}
          value={source.publicationDate ?? ""}
          onChange={(e) => onChange((s) => ({ ...s, publicationDate: toNullable(e.target.value) }))}
        />
      </div>

      <CorrectionHistory source={source} onAddCorrection={onAddCorrection} />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onVerify}>
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          {SOURCES_MANAGER.verify}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={SOURCES_MANAGER.remove(source.title)}
          onClick={onRemove}
          className="ml-auto"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {SOURCES_MANAGER.remove(source.title)}
        </Button>
      </div>
    </li>
  );
}

function CorrectionHistory({
  source,
  onAddCorrection,
}: {
  source: SourceRecord;
  onAddCorrection: (note: string, by: string | null) => void;
}) {
  const [adding, setAdding] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [by, setBy] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const noteId = React.useId();
  const byId = React.useId();
  const errorId = `${noteId}-error`;

  const submit = () => {
    const parsed = correctionInputSchema.safeParse({ note, by: by.trim() === "" ? null : by });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "A correction note is required.");
      return;
    }
    onAddCorrection(parsed.data.note, parsed.data.by);
    setNote("");
    setBy("");
    setError(null);
    setAdding(false);
  };

  return (
    <section aria-label={SOURCES_MANAGER.correctionHeading} className="flex flex-col gap-2 rounded-[var(--md-shape-field)] border border-border/60 bg-muted/20 p-3">
      <h3 className="text-[length:var(--md-label-large-size)] font-medium text-foreground">
        {SOURCES_MANAGER.correctionHeading}
      </h3>
      {source.correctionHistory.length === 0 ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{SOURCES_MANAGER.correctionEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {source.correctionHistory.map((c) => (
            <li key={c.id} className={cn(bodySmall, "text-foreground")}>
              <span className="text-muted-foreground">
                {formatDate(c.at)} · {SOURCES_MANAGER.correctionBy(c.by)}
              </span>
              <br />
              {c.note}
            </li>
          ))}
        </ol>
      )}

      {adding ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={noteId}>{SOURCES_MANAGER.correctionNoteLabel}</Label>
            <Textarea
              id={noteId}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
            />
            {error ? (
              <p id={errorId} role="alert" className={cn(bodySmall, "text-destructive")}>
                {error}
              </p>
            ) : null}
          </div>
          <FormField
            id={byId}
            label={SOURCES_MANAGER.correctionByLabel}
            value={by}
            onChange={(e) => setBy(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={submit}>
              {SOURCES_MANAGER.correctionSave}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setAdding(false); setError(null); }}>
              {SOURCES_MANAGER.correctionCancel}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {SOURCES_MANAGER.addCorrection}
          </Button>
        </div>
      )}
    </section>
  );
}
