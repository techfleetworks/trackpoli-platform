"use client";

import * as React from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/formatDate";
import { cn } from "@/lib/utils";
import { LEVEL_OF_OPERATION_LABEL } from "@/services/parties/adminPartyTypes";
import type { AdminPartyRow } from "@/services/parties/adminPartyTypes";
import { RegistrationStatusTag, SourceStatusTag, CompletenessMeter } from "./AdminPartyBadges";
import { PARTY_LIST, PARTY_FORM } from "./messages";

// The admin Party Directory table (Epic 1.5; mirrors `AdminTable`). A semantic <table> so screen readers
// get header/row/cell relationships for free (universal-accessibility-wcag); scope="col" labels each column.
// The row ⋯ menu carries Edit (the draft) and View public profile (the published route), both as real
// basePath-relative <Link>s (routing rule: no literal /admin in Next-aware nav). Dates render via the shared
// en-GB formatter (shown verbatim, paired with the "Last updated" column label).

const bodyMedium =
  "text-[length:var(--md-body-medium-size)] leading-[var(--md-body-medium-line)] tracking-[var(--md-body-medium-tracking)]";
const labelMedium =
  "text-[length:var(--md-label-medium-size)] font-medium leading-[var(--md-label-medium-line)] tracking-[var(--md-label-medium-tracking)]";

function RowMenu({ party }: { party: AdminPartyRow }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={PARTY_LIST.rowMenu.label(party.commonName)}>
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem asChild>
          <Link href={`/parties/${party.slug}/edit`}>{PARTY_LIST.rowMenu.edit}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/parties/${party.slug}/leadership`}>{PARTY_FORM.manage.leadership}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/parties/${party.slug}/sources`}>{PARTY_FORM.manage.sources}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/app/parties/${party.slug}`}>{PARTY_LIST.rowMenu.viewPublic}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminPartyTable({ parties }: { parties: AdminPartyRow[] }) {
  const cols = PARTY_LIST.columns;
  const th = cn("px-4 py-3 text-left whitespace-nowrap text-muted-foreground", labelMedium);
  const td = cn("px-4 py-3 align-middle", bodyMedium, "text-foreground");
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[840px] border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className={th}>{cols.party}</th>
            <th scope="col" className={th}>{cols.level}</th>
            <th scope="col" className={th}>{cols.registration}</th>
            <th scope="col" className={th}>{cols.source}</th>
            <th scope="col" className={th}>{cols.completeness}</th>
            <th scope="col" className={th}>{cols.updated}</th>
            <th scope="col" className={cn(th, "text-right")}>
              <span className="sr-only">{cols.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {parties.map((party) => (
            <tr key={party.id} className="border-b border-border last:border-0 hover:bg-muted/40">
              <td className={td}>
                <Link
                  href={`/parties/${party.slug}/edit`}
                  className="font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
                >
                  {party.commonName}
                </Link>
                <div className="text-muted-foreground">
                  {party.abbreviation}
                  {party.fullName !== party.commonName ? ` · ${party.fullName}` : ""}
                </div>
              </td>
              <td className={cn(td, "whitespace-nowrap")}>{LEVEL_OF_OPERATION_LABEL[party.levelOfOperation]}</td>
              <td className={td}>
                <RegistrationStatusTag status={party.registrationStatus} />
              </td>
              <td className={td}>
                <SourceStatusTag status={party.sourceStatus} />
              </td>
              <td className={td}>
                <CompletenessMeter value={party.dataCompleteness} />
              </td>
              <td className={cn(td, "whitespace-nowrap text-muted-foreground")}>
                {formatDate(party.lastUpdated)}
              </td>
              <td className={cn(td, "text-right")}>
                <RowMenu party={party} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
