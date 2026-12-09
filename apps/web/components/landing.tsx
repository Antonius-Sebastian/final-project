"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

const STEPS = [
  ["landing.step1Title", "landing.step1Body"],
  ["landing.step2Title", "landing.step2Body"],
  ["landing.step3Title", "landing.step3Body"],
  ["landing.step4Title", "landing.step4Body"],
] as const;

export function Landing() {
  const reduceMotion = useReducedMotion();
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-16 md:gap-24">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-w-2xl flex-col gap-6"
      >
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance text-foreground md:text-5xl">
          {t("landing.title")}
        </h1>
        <p className="max-w-[68ch] text-lg leading-relaxed text-muted-foreground">
          {t("landing.body")}
        </p>
        <AuthActions />
      </motion.div>

      <section className="flex flex-col gap-8" aria-labelledby="landing-flow">
        <h2
          id="landing-flow"
          className="font-heading text-2xl font-semibold tracking-tight text-foreground"
        >
          {t("landing.flowTitle")}
        </h2>
        <ol className="grid gap-8 md:grid-cols-4">
          {STEPS.map(([title, body], index) => (
            <li key={title} className="flex flex-col gap-2">
              <h3 className="font-heading text-lg font-semibold tracking-tight text-foreground">
                {index + 1}. {t(title)}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{t(body)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        className="grid items-start gap-8 border-t border-border pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:gap-12"
        aria-labelledby="landing-proof"
      >
        <div className="flex max-w-[68ch] flex-col gap-3">
          <h2
            id="landing-proof"
            className="font-heading text-2xl font-semibold tracking-tight text-foreground"
          >
            {t("landing.proofTitle")}
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            {t("landing.proofBody")}
          </p>
        </div>
        <DeskIllustration />
      </section>

      <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
        {t("landing.limit")}
      </p>

      <section
        className="flex flex-col gap-5 border-t border-border pt-12"
        aria-labelledby="landing-close"
      >
        <h2
          id="landing-close"
          className="font-heading text-3xl font-semibold tracking-tight text-foreground"
        >
          {t("landing.closeTitle")}
        </h2>
        <AuthActions />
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

function DeskIllustration() {
  const { t } = useI18n();
  const columns = [
    t("dash.symbol"),
    t("dash.price"),
    t("dash.day"),
    t("dash.sentiment"),
    t("dash.action"),
  ];
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-card">
      <figcaption className="border-b border-border px-4 py-3 text-xs text-muted-foreground">
        {t("landing.illustration")}
      </figcaption>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-border">
            <th scope="row" className="px-4 py-3 font-medium">
              BTC
            </th>
            <td className="px-4 py-3 text-muted-foreground">—</td>
            <td className="px-4 py-3 text-muted-foreground">—</td>
            <td className="px-4 py-3 text-muted-foreground">—</td>
            <td className="px-4 py-3 text-muted-foreground">—</td>
          </tr>
        </tbody>
      </table>
    </figure>
  );
}
