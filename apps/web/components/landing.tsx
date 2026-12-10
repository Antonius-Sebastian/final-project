"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function Landing() {
  const reduceMotion = useReducedMotion();
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-16 md:gap-20">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-w-2xl flex-col gap-5"
      >
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance text-foreground md:text-5xl">
          {t("landing.title")}
        </h1>
        <p className="text-lg leading-relaxed text-foreground">{t("landing.audience")}</p>
        <p className="max-w-[68ch] text-base leading-relaxed text-muted-foreground">
          {t("landing.body")}
        </p>
        <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
          {t("landing.limit")}
        </p>
        <p className="max-w-[68ch] text-base leading-relaxed text-muted-foreground">
          {t("landing.after")}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <AuthActions />
          <Link
            href="/help"
            className="text-sm font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
          >
            {t("landing.faq")}
          </Link>
        </div>
      </motion.div>

      <section className="flex max-w-5xl flex-col gap-6" aria-labelledby="landing-example">
        <div className="flex max-w-[68ch] flex-col gap-2">
          <h2
            id="landing-example"
            className="font-heading text-2xl font-semibold tracking-tight text-foreground"
          >
            {t("landing.exampleTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("landing.exampleNote")}</p>
        </div>
        <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
          <Example title={t("landing.bullLabel")} body={t("landing.bullBody")} tone="bullish" />
          <Example title={t("landing.bearLabel")} body={t("landing.bearBody")} tone="bearish" />
          <Example title={t("landing.recLabel")} body={t("landing.recBody")} tone="neutral" />
        </div>
      </section>
    </div>
  );
}

function AuthActions() {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap gap-3">
      <Button nativeButton={false} size="lg" className="h-10 px-4" render={<Link href="/login" />}>
        {t("landing.login")}
      </Button>
      <Button
        nativeButton={false}
        size="lg"
        variant="outline"
        className="h-10 px-4"
        render={<Link href="/register" />}
      >
        {t("landing.register")}
      </Button>
    </div>
  );
}

function Example({
  title,
  body,
  tone,
}: {
  title: string;
  body: string;
  tone: "bullish" | "bearish" | "neutral";
}) {
  return (
    <div className="flex flex-col gap-2 bg-card p-5">
      <h3
        className={
          tone === "bullish"
            ? "font-heading text-sm font-semibold text-bullish"
            : tone === "bearish"
              ? "font-heading text-sm font-semibold text-bearish"
              : "font-heading text-sm font-semibold text-foreground"
        }
      >
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
