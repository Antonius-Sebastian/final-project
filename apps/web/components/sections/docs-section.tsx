"use client";

import Link from "next/link";

import { PageFrame } from "@/components/page-frame";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";

const SECTIONS: { title: MessageKey; body: MessageKey }[] = [
  { title: "docs.purposeTitle", body: "docs.purposeBody" },
  { title: "docs.sourcesTitle", body: "docs.sourcesBody" },
  { title: "docs.debateTitle", body: "docs.debateBody" },
  { title: "docs.paperTitle", body: "docs.paperBody" },
  { title: "docs.backtestTitle", body: "docs.backtestBody" },
  { title: "docs.accountTitle", body: "docs.accountBody" },
  { title: "docs.limitsTitle", body: "docs.limitsBody" },
];

export function DocsSection() {
  const { t } = useI18n();

  return (
    <PageFrame
      title={t("docs.title")}
      description={t("docs.description")}
      action={
        <Button nativeButton={false} variant="outline" render={<Link href="/help" />}>
          {t("docs.home")}
        </Button>
      }
    >
      <div className="flex max-w-2xl flex-col gap-8">
        {SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <h2 className="font-heading text-lg font-semibold">{t(section.title)}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{t(section.body)}</p>
          </section>
        ))}
      </div>
    </PageFrame>
  );
}
