"use client";

import { PageFrame } from "@/components/page-frame";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";

const QUESTIONS: { q: MessageKey; a: MessageKey }[] = [
  { q: "help.qWhat", a: "help.aWhat" },
  { q: "help.qWho", a: "help.aWho" },
  { q: "help.qData", a: "help.aData" },
  { q: "help.qDebate", a: "help.aDebate" },
  { q: "help.qPaper", a: "help.aPaper" },
  { q: "help.qBacktest", a: "help.aBacktest" },
  { q: "help.qStops", a: "help.aStops" },
  { q: "help.qStart", a: "help.aStart" },
];

export function HelpSection() {
  const { t } = useI18n();

  return (
    <PageFrame title={t("help.title")} description={t("help.description")}>
      <dl className="flex max-w-3xl flex-col gap-8">
        {QUESTIONS.map((item) => (
          <div key={item.q} className="flex flex-col gap-2">
            <dt className="font-heading text-lg font-semibold tracking-tight text-foreground">
              {t(item.q)}
            </dt>
            <dd className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
              {t(item.a)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{t("help.contact")}</p>
    </PageFrame>
  );
}
