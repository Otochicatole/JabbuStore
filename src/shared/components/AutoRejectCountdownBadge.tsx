"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { BACKEND_URL } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";

export type AutoRejectEntityKind = "order_buy" | "order_sell" | "quote";

interface AutoRejectRulesState {
  enabled: boolean;
  days: number;
}

let cachedRules: AutoRejectRulesState | null = null;
let cachedAt = 0;
let pendingFetch: Promise<AutoRejectRulesState> | null = null;
const CACHE_TTL_MS = 30_000;

async function fetchAutoRejectRules(): Promise<AutoRejectRulesState> {
  const now = Date.now();
  if (cachedRules && now - cachedAt < CACHE_TTL_MS) {
    return cachedRules;
  }
  if (pendingFetch) {
    return pendingFetch;
  }

  pendingFetch = fetch(`${BACKEND_URL}/marketplace/settings/public`, {
    headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) throw new Error("Failed to load public settings");
      const data = await res.json();
      const next: AutoRejectRulesState = {
        enabled: Boolean(data?.autoRejectEnabled),
        days: Math.max(1, Number(data?.autoRejectDays) || 1),
      };
      cachedRules = next;
      cachedAt = Date.now();
      return next;
    })
    .catch(() => ({ enabled: false, days: 1 }))
    .finally(() => {
      pendingFetch = null;
    });

  return pendingFetch;
}

function isStatusEligible(kind: AutoRejectEntityKind, status: string): boolean {
  if (kind === "order_buy") return status === "PENDING_PAYMENT";
  if (kind === "order_sell") {
    return status === "PENDING_PAYMENT" || status === "AWAITING_APPROVAL";
  }
  return status === "PENDING" || status === "QUOTED";
}

function formatRemaining(
  remainingMs: number,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (remainingMs <= 0) {
    return t("autoReject.expired");
  }

  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 1) {
    return t("autoReject.expiresInDays", { days, hours });
  }
  if (hours >= 1) {
    return t("autoReject.expiresInHours", { hours, minutes });
  }
  return t("autoReject.expiresInMinutes", { minutes: Math.max(1, minutes) });
}

export function AutoRejectCountdownBadge({
  createdAt,
  status,
  kind,
  className = "",
}: {
  createdAt: string;
  status: string;
  kind: AutoRejectEntityKind;
  className?: string;
}) {
  const { locale, t } = useI18n();
  const [rules, setRules] = useState<AutoRejectRulesState | null>(() => cachedRules);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const eligible = isStatusEligible(kind, status);

  useEffect(() => {
    if (!eligible) return;
    let active = true;
    void fetchAutoRejectRules().then((result) => {
      if (active) setRules(result);
    });
    return () => {
      active = false;
    };
  }, [eligible]);

  useEffect(() => {
    if (!eligible || !rules?.enabled) return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [eligible, rules?.enabled]);

  if (!eligible || !rules?.enabled) {
    return null;
  }

  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) {
    return null;
  }

  const expiresAtMs = createdMs + rules.days * 24 * 60 * 60 * 1000;
  const remainingMs = expiresAtMs - nowMs;
  const isUrgent = remainingMs <= 6 * 60 * 60 * 1000;
  const isExpired = remainingMs <= 0;

  const dateLocale = locale === "br" ? "pt-BR" : locale === "es" ? "es-AR" : "en-US";
  const expiresFormatted = new Intl.DateTimeFormat(dateLocale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(expiresAtMs));

  const toneClass = isExpired
    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
    : isUrgent
      ? "border-amber-500/35 bg-amber-500/15 text-amber-300"
      : "border-amber-500/20 bg-amber-500/[0.08] text-amber-200/90";

  return (
    <span
      title={t("autoReject.expiresAtTooltip", { date: expiresFormatted })}
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-tight ${toneClass} ${className}`}
    >
      <Clock className="h-3 w-3 shrink-0" />
      <span>{formatRemaining(remainingMs, t)}</span>
    </span>
  );
}
