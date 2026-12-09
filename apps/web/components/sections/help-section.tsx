"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { useTour } from "@/components/help-tour";
import { PageFrame } from "@/components/page-frame";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";

const STEPS: MessageKey[] = [
  "help.s1",
  "help.s2",
  "help.s3",
  "help.s4",
  "help.s5",
  "help.s6",
  "help.s7",
];

const PAGES: { href: string | null; label: MessageKey; summary: MessageKey }[] = [
  { href: "/", label: "help.pageDashboard", summary: "help.pageDashboardBody" },
  { href: null, label: "help.pageAsset", summary: "help.pageAssetBody" },
  { href: "/journal", label: "help.pageJournal", summary: "help.pageJournalBody" },
  { href: "/account", label: "help.pageAccount", summary: "help.pageAccountBody" },
  { href: "/settings", label: "help.pageSettings", summary: "help.pageSettingsBody" },
  { href: "/help", label: "help.pageHelp", summary: "help.pageHelpBody" },
  { href: "/docs", label: "help.pageDocs", summary: "help.pageDocsBody" },
];

function Settle({ index, children }: { index: number; children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6, filter: "blur(3px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        delay: Math.min(index * 0.04, 0.2),
        duration: 0.28,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

export function HelpSection() {
  const { t } = useI18n();
  const tour = useTour();

  return (
    <PageFrame
      title={t("help.title")}
      description={t("help.description")}
      action={
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={tour.start}>
            {t("help.tour")}
          </Button>
          <Button nativeButton={false} variant="outline" render={<Link href="/docs" />}>
            {t("help.docs")}
          </Button>
          <Button nativeButton={false} variant="outline" render={<Link href="/" />}>
            {t("help.dashboard")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Settle index={0}>
          <Card>
            <CardHeader>
              <CardTitle>{t("help.whatTitle")}</CardTitle>
              <CardDescription>{t("help.whatBody")}</CardDescription>
            </CardHeader>
          </Card>
        </Settle>
        <Settle index={1}>
          <Card>
            <CardHeader>
              <CardTitle>{t("help.flowTitle")}</CardTitle>
              <CardDescription>{t("help.flowBody")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-2 text-sm">
                {STEPS.map((step, index) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[0.7rem] text-muted-foreground">
                      {index + 1}
                    </span>
                    <span>{t(step)}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </Settle>
        <Settle index={2}>
          <Card>
            <CardHeader>
              <CardTitle>{t("help.pagesTitle")}</CardTitle>
              <CardDescription>{t("help.pagesBody")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {PAGES.map((page) => (
                  <li key={page.label} className="text-sm">
                    {page.href ? (
                      <Link
                        href={page.href}
                        className="font-medium text-foreground no-underline transition-colors duration-150 hover:text-primary"
                      >
                        {t(page.label)}
                      </Link>
                    ) : (
                      <p className="font-medium text-foreground">{t(page.label)}</p>
                    )}
                    <p className="text-muted-foreground">{t(page.summary)}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </Settle>
      </div>
    </PageFrame>
  );
}
