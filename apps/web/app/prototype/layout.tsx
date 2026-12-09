import { Suspense } from "react";
import type { Metadata } from "next";

import { PrototypeFrame } from "@/components/prototype/frame";

export const metadata: Metadata = {
  title: "Layout prototypes · Analysis Room",
  description:
    "Dashboard and asset-detail layout prototypes for Analysis Room. Educational simulation only.",
};

export default function PrototypeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-6 text-sm text-muted-foreground md:px-6 md:py-8">
          Loading prototypes…
        </div>
      }
    >
      <PrototypeFrame>{children}</PrototypeFrame>
    </Suspense>
  );
}
