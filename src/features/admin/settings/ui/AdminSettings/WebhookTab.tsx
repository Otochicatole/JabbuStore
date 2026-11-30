"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Loader2,
  Play,
  RefreshCw,
  ScrollText,
  Send,
  Settings2,
  Square,
  XCircle,
  Zap,
} from "lucide-react";
import { BACKEND_URL } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { AdminAlert, AdminBadge, AdminButton, AdminSection } from "@/features/admin/ui/AdminShell";
import { FieldLabel, SaveButton, SectionHeader, StyledInput } from "./FormControls";
import { SettingsState } from "./index";

type WebhookTargetFormat = "discord" | "slack" | "json";
type WebhookSubTab = "config" | "simulations" | "logs";
type WebhookCategory =
  | "orders"
  | "sell_orders"
  | "quotes"
  | "raffles"
  | "tickets"
  | "community";

interface WebhookEventCatalogItem {
  key: string;
  category: WebhookCategory;
  title: string;
  description: string;
  sampleSummary: string;
  sampleData: Record<string, unknown>;
}

interface WebhookSimulationResult {
  ok: boolean;
  skipped?: boolean;
  event: string;
  format: WebhookTargetFormat;
  statusCode: number | null;
  durationMs: number;
  error: string | null;
  responseSnippet: string | null;
  payloadPreview?: Record<string, unknown>;
}

interface WebhookDeliveryLog {
  id: string;
  event: string;
  simulated: boolean;
  format: WebhookTargetFormat;
  targetHost: string;
  ok: boolean;
  statusCode: number | null;
  durationMs: number;
  error: string | null;
  responseSnippet: string | null;
  timestamp: string;
}

interface WebhookTabProps {
  settings: SettingsState;
  setSettings: React.Dispatch<React.SetStateAction<SettingsState>>;
  saving: boolean;
  saved: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

const CATEGORY_ORDER: WebhookCategory[] = [
  "orders",
  "sell_orders",
  "quotes",
  "raffles",
  "tickets",
  "community",
];

function detectClientFormat(url: string | null | undefined): WebhookTargetFormat {
  const raw = (url || "").trim();
  if (!raw) return "json";
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (
      (host === "discord.com" ||
        host === "discordapp.com" ||
        host === "ptb.discord.com" ||
        host === "canary.discord.com") &&
      path.includes("/api/webhooks/")
    ) {
      return "discord";
    }
    if (host === "hooks.slack.com" && path.startsWith("/services/")) {
      return "slack";
    }
  } catch {
    // ignore incomplete url while typing
  }
  return "json";
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function WebhookTab({
  settings,
  setSettings,
  saving,
  saved,
  onSubmit,
}: WebhookTabProps) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawTabParam = searchParams.get("tab");
  const activeSubTab: WebhookSubTab =
    rawTabParam === "simulations" || rawTabParam === "logs" ? rawTabParam : "config";

  const handleSelectSubTab = (tab: WebhookSubTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "config") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    if (tab === "logs") void fetchLogs();
  };

  const [catalog, setCatalog] = useState<WebhookEventCatalogItem[]>([]);
  const [logs, setLogs] = useState<WebhookDeliveryLog[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [simulatingEvent, setSimulatingEvent] = useState<string | null>(null);
  const [simulatingAll, setSimulatingAll] = useState(false);
  const [allProgress, setAllProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [resultsByEvent, setResultsByEvent] = useState<Record<string, WebhookSimulationResult>>({});
  const [expandedPayloads, setExpandedPayloads] = useState<Record<string, boolean>>({});
  const [simError, setSimError] = useState<string | null>(null);
  const stopAllRef = useRef(false);

  const detectedFormat = useMemo(
    () => detectClientFormat(settings.webhookUrl),
    [settings.webhookUrl],
  );

  const groupedCatalog = useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      items: catalog.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [catalog]);

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/admin/marketplace/settings/webhook/logs`, {
        credentials: "include",
        cache: "no-store",
        headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.logs)) {
        setLogs(data.logs);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [catRes, logsRes] = await Promise.all([
          fetch(`${BACKEND_URL}/admin/marketplace/settings/webhook/catalog`, {
            credentials: "include",
            cache: "no-store",
            headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
          }),
          fetch(`${BACKEND_URL}/admin/marketplace/settings/webhook/logs`, {
            credentials: "include",
            cache: "no-store",
            headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
          }),
        ]);

        if (!active) return;

        if (catRes.ok) {
          const catData = await catRes.json();
          if (Array.isArray(catData?.catalog)) {
            setCatalog(catData.catalog);
          }
        }
        if (logsRes.ok) {
          const logsData = await logsRes.json();
          if (Array.isArray(logsData?.logs)) {
            setLogs(logsData.logs);
          }
        }
      } catch (err) {
        console.error("[WebhookTab] Error loading webhook catalog/logs:", err);
      } finally {
        if (active) setLoadingMeta(false);
      }
    })();

    return () => {
      active = false;
      stopAllRef.current = true;
    };
  }, []);

  const runSimulation = async (eventKey: string): Promise<WebhookSimulationResult | null> => {
    const trimmedUrl = (settings.webhookUrl || "").trim();
    if (!trimmedUrl) {
      setSimError(t("admin.settings.webhookNeedUrl"));
      return null;
    }

    setSimError(null);
    setSimulatingEvent(eventKey);

    try {
      const res = await fetch(`${BACKEND_URL}/admin/marketplace/settings/webhook/simulate`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Tunnel-Skip-AntiPhishing-Page": "true",
        },
        body: JSON.stringify({
          event: eventKey,
          webhookUrl: trimmedUrl,
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = payload?.error || `HTTP ${res.status}`;
        setSimError(errMsg);
        const failedResult: WebhookSimulationResult = {
          ok: false,
          event: eventKey,
          format: detectedFormat,
          statusCode: res.status,
          durationMs: 0,
          error: errMsg,
          responseSnippet: null,
        };
        setResultsByEvent((prev) => ({ ...prev, [eventKey]: failedResult }));
        return failedResult;
      }

      const simResult = payload as WebhookSimulationResult;
      setResultsByEvent((prev) => ({ ...prev, [eventKey]: simResult }));
      return simResult;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error de conexión";
      setSimError(msg);
      return null;
    } finally {
      setSimulatingEvent(null);
    }
  };

  const handleSimulateSingle = async (eventKey: string) => {
    if (simulatingAll || simulatingEvent) return;
    await runSimulation(eventKey);
    await fetchLogs();
  };

  const handleSimulateAll = async () => {
    if (simulatingAll || catalog.length === 0) return;
    const trimmedUrl = (settings.webhookUrl || "").trim();
    if (!trimmedUrl) {
      setSimError(t("admin.settings.webhookNeedUrl"));
      return;
    }

    stopAllRef.current = false;
    setSimError(null);
    setSimulatingAll(true);
    setAllProgress({ done: 0, total: catalog.length });

    for (let i = 0; i < catalog.length; i++) {
      if (stopAllRef.current) break;
      const item = catalog[i];
      if (!item) continue;
      await runSimulation(item.key);
      setAllProgress({ done: i + 1, total: catalog.length });
      if (i < catalog.length - 1 && !stopAllRef.current) {
        await sleep(450);
      }
    }

    setSimulatingAll(false);
    await fetchLogs();
  };

  const handleStopAll = () => {
    stopAllRef.current = true;
  };

  const togglePayloadPreview = (eventKey: string) => {
    setExpandedPayloads((prev) => ({ ...prev, [eventKey]: !prev[eventKey] }));
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#141124] p-1.5 w-fit">
        {(
          [
            {
              id: "config" as const,
              label: t("admin.settings.webhookSubTab.config"),
              icon: Settings2,
              count: null,
            },
            {
              id: "simulations" as const,
              label: t("admin.settings.webhookSubTab.simulations"),
              icon: Zap,
              count: catalog.length > 0 ? catalog.length : null,
            },
            {
              id: "logs" as const,
              label: t("admin.settings.webhookSubTab.logs"),
              icon: ScrollText,
              count: logs.length > 0 ? logs.length : null,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? "bg-accent text-white shadow-sm"
                  : "text-[#9e98b6] hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    isActive ? "bg-white/20 text-white" : "bg-white/[0.07] text-[#c2bdd6]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeSubTab === "config" && (
        <AdminSection>
          <SectionHeader
            title={t("admin.settings.webhookTitle")}
            desc={t("admin.settings.webhookDescFull")}
          />
          <form onSubmit={onSubmit} className="max-w-2xl space-y-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel>{t("admin.settings.webhookUrl")}</FieldLabel>
                {settings.webhookUrl?.trim() && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#9e98b6]">
                    <span>{t("admin.settings.webhookFormatDetected")}:</span>
                    <AdminBadge
                      tone={
                        detectedFormat === "discord"
                          ? "accent"
                          : detectedFormat === "slack"
                            ? "success"
                            : "info"
                      }
                    >
                      {t(`admin.settings.webhookFormat.${detectedFormat}`)}
                    </AdminBadge>
                  </div>
                )}
              </div>
              <StyledInput
                type="url"
                placeholder={t("admin.settings.webhookExample")}
                value={settings.webhookUrl || ""}
                onChange={(e) =>
                  setSettings((prev: SettingsState) => ({ ...prev, webhookUrl: e.target.value }))
                }
                className="font-mono"
              />
              <p className="text-xs leading-relaxed text-[#9e98b6]">
                {t("admin.settings.webhookHelp")}
              </p>
            </div>

            <SaveButton
              saving={saving}
              saved={saved}
              label={t("admin.settings.saveWebhook")}
            />
          </form>
        </AdminSection>
      )}

      {/* Interactive Webhook Event Simulator */}
      {activeSubTab === "simulations" && (
        <AdminSection className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-white">
                  {t("admin.settings.webhookSimulatorTitle")}
                </h3>
                {catalog.length > 0 && (
                  <AdminBadge tone="accent" className="tabular-nums">
                    {catalog.length}
                  </AdminBadge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#9e98b6]">
                {t("admin.settings.webhookSimulatorDesc")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {simulatingAll ? (
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleStopAll}
                icon={Square}
              >
                {t("admin.settings.webhookStopSimulation")} ({allProgress.done}/{allProgress.total})
              </AdminButton>
            ) : (
              <AdminButton
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSimulateAll}
                disabled={loadingMeta || catalog.length === 0 || Boolean(simulatingEvent)}
                icon={Play}
              >
                {t("admin.settings.webhookSimulateAll")}
              </AdminButton>
            )}
          </div>
        </div>

        {simError && (
          <AdminAlert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{simError}</span>
              <button
                type="button"
                onClick={() => setSimError(null)}
                className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </AdminAlert>
        )}

        {loadingMeta ? (
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 animate-pulse" aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.07] bg-[#120e21] p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="h-3.5 w-36 rounded bg-white/[0.1]" />
                      <div className="h-4 w-28 rounded bg-white/[0.06]" />
                    </div>
                    <div className="h-3 w-4/5 rounded bg-white/[0.06]" />
                  </div>
                  <div className="h-7 w-20 rounded-md bg-accent/20" />
                </div>
                <div className="flex justify-end">
                  <div className="h-3 w-20 rounded bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedCatalog.map((group) => (
              <div key={group.category} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#b6afcf]">
                    {t(`admin.settings.webhookCat.${group.category}`)}
                  </h4>
                  <span className="text-[11px] text-[#7d7698] tabular-nums">
                    {group.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                  {group.items.map((item) => {
                    const result = resultsByEvent[item.key];
                    const isBusy = simulatingEvent === item.key;
                    const isExpanded = Boolean(expandedPayloads[item.key]);
                    const previewObj = result?.payloadPreview ?? item.sampleData;

                    return (
                      <div
                        key={item.key}
                        className="rounded-lg border border-white/[0.07] bg-[#120e21] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-white">
                                {item.title}
                              </span>
                              <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-[#c2bdd6]">
                                {item.key}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-[#9e98b6]">
                              {item.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleSimulateSingle(item.key)}
                            disabled={isBusy || (simulatingAll && simulatingEvent !== item.key)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-accent/35 bg-accent/15 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent/25 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            {isBusy
                              ? t("admin.settings.webhookSimulating")
                              : t("admin.settings.webhookSimulateBtn")}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="min-w-0">
                            {result && (
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                                  result.ok
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-rose-500/15 text-rose-300"
                                }`}
                              >
                                {result.ok ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                ) : (
                                  <XCircle className="h-3 w-3 shrink-0" />
                                )}
                                {result.ok
                                  ? `HTTP ${result.statusCode ?? 200} · ${result.durationMs}ms`
                                  : result.error || `HTTP ${result.statusCode ?? 0}`}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => togglePayloadPreview(item.key)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#8e88a6] hover:text-white transition-colors cursor-pointer ml-auto"
                          >
                            <Code2 className="h-3 w-3" />
                            {t("admin.settings.webhookPreviewPayload")}
                            {isExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        </div>

                        {isExpanded && (
                          <pre className="max-h-48 overflow-auto rounded border border-white/10 bg-[#0a0714] p-2.5 text-[10px] font-mono text-[#c9c3de] custom-scrollbar">
                            {JSON.stringify(previewObj, null, 2)}
                          </pre>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        </AdminSection>
      )}

      {/* Delivery Logs */}
      {activeSubTab === "logs" && (
        <AdminSection className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">
            {t("admin.settings.webhookLogsTitle")}
          </h3>
          <AdminButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void fetchLogs()}
            icon={RefreshCw}
          >
            {t("admin.settings.webhookLogsRefresh")}
          </AdminButton>
        </div>

        {logs.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#8e88a6]">
            {t("admin.settings.webhookLogsEmpty")}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-white/[0.06] bg-[#0d0a18] max-h-72 overflow-y-auto custom-scrollbar">
            <table className="w-full min-w-[600px] text-left text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#141024] text-[10px] uppercase tracking-wider text-[#9e98b6] border-b border-white/[0.06]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Evento</th>
                  <th className="px-3 py-2 font-semibold">Origen</th>
                  <th className="px-3 py-2 font-semibold">Formato</th>
                  <th className="px-3 py-2 font-semibold">Estado</th>
                  <th className="px-3 py-2 font-semibold text-right">Latencia</th>
                  <th className="px-3 py-2 font-semibold">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2 font-mono text-[11px] text-white">
                      {log.event}
                    </td>
                    <td className="px-3 py-2">
                      <AdminBadge tone={log.simulated ? "warning" : "success"}>
                        {log.simulated ? "SIM" : "REAL"}
                      </AdminBadge>
                    </td>
                    <td className="px-3 py-2 uppercase text-[10px] text-[#b6afcf]">
                      {log.format}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          log.ok ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {log.ok ? "OK" : "ERR"} {log.statusCode ?? "-"}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-[#9e98b6]">
                      {log.durationMs}ms
                    </td>
                    <td className="px-3 py-2 max-w-[240px] truncate text-[#9e98b6]">
                      {log.error || log.targetHost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </AdminSection>
      )}
    </div>
  );
}
