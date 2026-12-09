import { Suspense } from "react";

import { AssetDetail } from "@/components/board/detail";

export default function AssetPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading asset…</p>}
    >
      <AssetFromParams params={params} />
    </Suspense>
  );
}

async function AssetFromParams({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  return <AssetDetail symbol={symbol} />;
}
