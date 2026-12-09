import { Suspense } from "react";
import { redirect } from "next/navigation";

export default function PrototypeAssetRedirect({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectToAsset params={params} />
    </Suspense>
  );
}

async function RedirectToAsset({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  redirect(`/assets/${symbol}`);
  return null;
}
