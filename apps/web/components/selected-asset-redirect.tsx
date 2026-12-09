"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { boardStatus } from "@/lib/board";
import { useWorkspace } from "@/lib/workspace-context";

export function SelectedAssetRedirect() {
  const { assets, selected, error, paperCash, journalError } = useWorkspace();
  const router = useRouter();
  const status = boardStatus({
    assetCount: assets.length,
    error,
    paperCash,
    journalError,
  });

  useEffect(() => {
    if (status === "pending") {
      return;
    }
    if (selected) {
      router.replace(`/assets/${selected.symbol.toLowerCase()}`);
      return;
    }
    router.replace("/");
  }, [router, selected, status]);

  return <p className="text-sm text-muted-foreground">Opening the asset…</p>;
}
