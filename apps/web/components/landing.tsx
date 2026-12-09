"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function Landing() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 12, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex max-w-xl flex-col gap-8"
    >
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance text-foreground md:text-5xl">
          Read both sides before you decide.
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Analysis Room follows one asset at a time. A bullish agent and a
          bearish agent argue it in the open. You see the recommendation and
          its reasoning, and you can record a paper trade with virtual cash.
          No live orders, no real funds, and no financial advice.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          nativeButton={false}
          size="lg"
          className="h-10 px-4"
          render={<Link href="/login" />}
        >
          Log in
        </Button>
        <Button
          nativeButton={false}
          size="lg"
          variant="outline"
          className="h-10 px-4"
          render={<Link href="/register" />}
        >
          Register
        </Button>
      </div>
    </motion.div>
  );
}
