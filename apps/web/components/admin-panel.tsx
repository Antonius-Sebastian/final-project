"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { PageFrame } from "@/components/page-frame";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readApiError } from "@/lib/api-error";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

type Config = {
  llm_base_url: string | null;
  llm_model: string | null;
  llm_api_key_last4: string | null;
  llm_api_key_set: boolean;
  byok_enabled: boolean;
  price_enabled: boolean;
  news_enabled: boolean;
  sentiment_enabled: boolean;
  onchain_enabled: boolean;
  price_base_url: string | null;
  news_base_url: string | null;
  sentiment_base_url: string | null;
  onchain_base_url: string | null;
};

export function AdminScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [config, setConfig] = useState<Config | null>(null);
  const [model, setModel] = useState("");
  const [base, setBase] = useState("");
  const [key, setKey] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [byok, setByok] = useState(true);
  const [price, setPrice] = useState(true);
  const [news, setNews] = useState(true);
  const [sentiment, setSentiment] = useState(true);
  const [onchain, setOnchain] = useState(true);
  const [priceUrl, setPriceUrl] = useState("");
  const [newsUrl, setNewsUrl] = useState("");
  const [sentimentUrl, setSentimentUrl] = useState("");
  const [onchainUrl, setOnchainUrl] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!user?.is_superuser) {
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/admin/config");
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setError(await readApiError(response, t("errors.adminLoad")));
          return;
        }
        const body = (await response.json()) as Config;
      if (cancelled) {
        return;
      }
      setConfig(body);
      setModel(body.llm_model ?? "");
      setBase(body.llm_base_url ?? "");
      setByok(body.byok_enabled);
      setPrice(body.price_enabled);
      setNews(body.news_enabled);
      setSentiment(body.sentiment_enabled);
      setOnchain(body.onchain_enabled);
      setPriceUrl(body.price_base_url ?? "");
      setNewsUrl(body.news_base_url ?? "");
      setSentimentUrl(body.sentiment_base_url ?? "");
        setOnchainUrl(body.onchain_base_url ?? "");
      } catch {
        if (!cancelled) {
          setError(t("errors.unreachable"));
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [t, user?.is_superuser]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSaved(false);
    const payload: Record<string, unknown> = {
      llm_model: model,
      llm_base_url: base,
      byok_enabled: byok,
      price_enabled: price,
      news_enabled: news,
      sentiment_enabled: sentiment,
      onchain_enabled: onchain,
      price_base_url: priceUrl,
      news_base_url: newsUrl,
      sentiment_base_url: sentimentUrl,
      onchain_base_url: onchainUrl,
      clear_llm_api_key: clearKey,
    };
    if (key.trim()) {
      payload.llm_api_key = key.trim();
    }
    try {
      const response = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError(await readApiError(response, t("errors.adminSave")));
        setPending(false);
        return;
      }
      const body = (await response.json()) as Config;
      setConfig(body);
      setKey("");
      setClearKey(false);
      setSaved(true);
    } catch {
      setError(t("errors.unreachable"));
    }
    setPending(false);
  }

  if (!user?.is_superuser) {
    return (
      <PageFrame
        title={t("admin.title")}
        description={t("admin.denied")}
        action={
          <Button nativeButton={false} variant="outline" render={<Link href="/" />}>
            {t("admin.home")}
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">{t("admin.denied")}</p>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      title={t("admin.title")}
      description={t("admin.description")}
      action={
        <Button nativeButton={false} variant="outline" render={<Link href="/" />}>
          {t("admin.home")}
        </Button>
      }
    >
      <form className="flex max-w-xl flex-col gap-6" onSubmit={onSubmit}>
        <section className="flex flex-col gap-4" aria-labelledby="admin-llm">
          <h2 id="admin-llm" className="font-heading text-lg font-semibold">
            {t("admin.llm")}
          </h2>
          <div className="flex flex-col gap-2">
            <Label htmlFor="llm-model">{t("admin.model")}</Label>
            <Input id="llm-model" value={model} onChange={(event) => setModel(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="llm-base">{t("admin.base")}</Label>
            <Input id="llm-base" value={base} onChange={(event) => setBase(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="llm-key">{t("admin.key")}</Label>
            <Input
              id="llm-key"
              type="password"
              autoComplete="off"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              aria-describedby="llm-key-hint"
            />
            <p id="llm-key-hint" className="text-sm text-muted-foreground">
              {t("admin.keyHint")}
              {config?.llm_api_key_set ? ` ····${config.llm_api_key_last4 ?? ""}` : ""}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={clearKey}
              onChange={(event) => setClearKey(event.target.checked)}
            />
            {t("admin.clearKey")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={byok} onChange={(event) => setByok(event.target.checked)} />
            {t("admin.byok")}
          </label>
        </section>
        <section className="flex flex-col gap-4" aria-labelledby="admin-connectors">
          <h2 id="admin-connectors" className="font-heading text-lg font-semibold">
            {t("admin.connectors")}
          </h2>
          <Flag id="price-on" label={t("admin.price")} checked={price} onChange={setPrice} />
          <UrlField id="price-url" label={t("admin.priceUrl")} value={priceUrl} onChange={setPriceUrl} />
          <Flag id="news-on" label={t("admin.news")} checked={news} onChange={setNews} />
          <UrlField id="news-url" label={t("admin.newsUrl")} value={newsUrl} onChange={setNewsUrl} />
          <Flag id="sentiment-on" label={t("admin.sentiment")} checked={sentiment} onChange={setSentiment} />
          <UrlField
            id="sentiment-url"
            label={t("admin.sentimentUrl")}
            value={sentimentUrl}
            onChange={setSentimentUrl}
          />
          <Flag id="onchain-on" label={t("admin.onchain")} checked={onchain} onChange={setOnchain} />
          <UrlField
            id="onchain-url"
            label={t("admin.onchainUrl")}
            value={onchainUrl}
            onChange={setOnchainUrl}
          />
        </section>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {saved ? (
          <p className="text-sm" role="status">
            {t("admin.saved")}
          </p>
        ) : null}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("admin.saving") : t("admin.save")}
        </Button>
      </form>
    </PageFrame>
  );
}

function Flag({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function UrlField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
