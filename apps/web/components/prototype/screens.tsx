"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { PrototypeAccount, PrototypeJournal } from "@/components/prototype/account-screens";
import { DeskDashboard, DeskDetail } from "@/components/prototype/desk";
import { LedgerDashboard, LedgerDetail } from "@/components/prototype/ledger";
import { usePrototype } from "@/components/prototype/prototype-context";
import { SplitDashboard, SplitDetail } from "@/components/prototype/split";

export function PrototypeDashboard() {
  const { variant } = usePrototype();
  if (variant === "desk") {
    return <DeskDashboard />;
  }
  if (variant === "split") {
    return <SplitDashboard />;
  }
  return <LedgerDashboard />;
}

export function PrototypeDetail() {
  const params = useParams<{ symbol: string }>();
  const { variant, href } = usePrototype();
  const raw = Array.isArray(params.symbol) ? params.symbol[0] : params.symbol;
  const symbol = (raw ?? "").toUpperCase();

  if (!/^[A-Z0-9]{1,20}$/.test(symbol)) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Unknown asset
        </h1>
        <p className="text-sm text-muted-foreground">
          Asset symbols use letters and digits, up to 20 characters.
        </p>
        <Link href={href("/prototype")} className="text-sm font-medium text-primary no-underline">
          All assets
        </Link>
      </div>
    );
  }

  if (variant === "desk") {
    return <DeskDetail symbol={symbol} />;
  }
  if (variant === "split") {
    return <SplitDetail symbol={symbol} />;
  }
  return <LedgerDetail symbol={symbol} />;
}

export function PrototypeJournalScreen() {
  return <PrototypeJournal />;
}

export function PrototypeAccountScreen() {
  return <PrototypeAccount />;
}
