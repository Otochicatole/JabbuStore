"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";
import { BACKEND_URL } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { useLocalizedPath } from "@/shared/i18n/useLocalizedPath";
import {
  AdminAlert,
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminHeader,
  AdminLoadingState,
  AdminPage,
  AdminSection,
  AdminStatCard,
} from "@/features/admin/ui/AdminShell";

type AnalyticsPeriod = "day" | "month" | "year" | "custom";
type ChartMetricMode = "amounts" | "orders";

interface AnalyticsSeriesPoint {
  key: string;
  label: string;
  revenueUsd: number;
  costUsd: number;
  profitUsd: number;
  ordersCount: number;
}

interface UndeclaredOrderSummary {
  orderId: string;
  createdAt: string;
  status: string;
  totalPriceUsd: number;
  buyerName: string;
  buyerSteamId: string | null;
  buyerAvatar: string | null;
  totalItemsCount: number;
  undeclaredItemsCount: number;
  undeclaredItemNames: string[];
}

interface SalesAnalyticsResponse {
  period: AnalyticsPeriod;
  granularity: "hour" | "day" | "month";
  range: {
    startDate: string;
    endDate: string;
  };
  summary: {
    totalOrdersCount: number;
    skinOrdersCount: number;
    raffleOrdersCount: number;
    totalItemsSoldCount: number;
    declaredItemsCount: number;
    undeclaredItemsCount: number;
    undeclaredOrdersCount: number;
    totalRevenueUsd: number;
    skinRevenueUsd: number;
    raffleRevenueUsd: number;
    declaredRevenueUsd: number;
    declaredCostUsd: number;
    declaredSkinProfitUsd: number;
    totalProfitUsd: number;
    declaredMarginPercent: number;
    overallMarginPercent: number;
    averageOrderValueUsd: number;
  };
  series: AnalyticsSeriesPoint[];
  undeclaredOrders: UndeclaredOrderSummary[];
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentMonthString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function AdminAnalyticsPage() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const localizePath = useLocalizedPath();

  const [period, setPeriod] = useState<AnalyticsPeriod>("month");
  const [selectedDay, setSelectedDay] = useState<string>(() => getTodayDateString());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthString());
  const [selectedYear, setSelectedYear] = useState<string>(() => String(new Date().getFullYear()));
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}-01`;
  });
  const [customTo, setCustomTo] = useState<string>(() => getTodayDateString());

  const [chartMode, setChartMode] = useState<ChartMetricMode>("amounts");
  const [hoveredPoint, setHoveredPoint] = useState<AnalyticsSeriesPoint | null>(null);
  const [undeclaredModalOpen, setUndeclaredModalOpen] = useState(false);

  const [data, setData] = useState<SalesAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "br" ? "pt-BR" : locale === "es" ? "es-AR" : "en-US";
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(dateLocale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [dateLocale],
  );

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period });
      if (period === "day") params.set("date", selectedDay);
      if (period === "month") params.set("date", selectedMonth);
      if (period === "year") params.set("date", selectedYear);
      if (period === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }

      const res = await fetch(`${BACKEND_URL}/orders/analytics?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
        headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
      });

      if (res.status === 401) {
        router.push(localizePath("/admin/login"));
        return;
      }

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || t("admin.analytics.loadError"));
      }

      const payload = (await res.json()) as SalesAnalyticsResponse;
      setData(payload);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : t("admin.analytics.loadError"));
    } finally {
      setLoading(false);
    }
  }, [period, selectedDay, selectedMonth, selectedYear, customFrom, customTo, router, localizePath, t]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchAnalytics();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [fetchAnalytics]);

  useEffect(() => {
    if (!undeclaredModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUndeclaredModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undeclaredModalOpen]);

  const maxChartValue = useMemo(() => {
    if (!data?.series.length) return 1;
    if (chartMode === "orders") {
      return Math.max(1, ...data.series.map((p) => p.ordersCount));
    }
    return Math.max(
      1,
      ...data.series.map((p) => Math.max(p.revenueUsd, p.costUsd, Math.abs(p.profitUsd))),
    );
  }, [data, chartMode]);

  const summary = data?.summary;

  return (
    <AdminPage>
      <AdminHeader
        title={t("admin.analytics.title")}
        description={t("admin.analytics.description")}
        icon={BarChart3}
        actions={
          <AdminButton
            type="button"
            icon={RefreshCw}
            variant="secondary"
            loading={loading}
            onClick={() => void fetchAnalytics()}
          >
            {t("common.refresh")}
          </AdminButton>
        }
      />

      {error && <AdminAlert>{error}</AdminAlert>}

      {/* Period & Date Filters */}
      <AdminSection className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#0d0a18] p-1">
            {(["day", "month", "year", "custom"] as const).map((item) => {
              const active = period === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPeriod(item)}
                  className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-accent text-white"
                      : "text-[#a39db9] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {t(`admin.analytics.period.${item}`)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {period === "day" && (
              <label className="flex items-center gap-2 text-xs text-[#9e98b6]">
                <Calendar className="h-4 w-4 text-accent" />
                <input
                  type="date"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="h-9 rounded-md border border-white/10 bg-[#0d0a18] px-3 text-xs text-white outline-none focus:border-accent"
                />
              </label>
            )}

            {period === "month" && (
              <label className="flex items-center gap-2 text-xs text-[#9e98b6]">
                <Calendar className="h-4 w-4 text-accent" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-9 rounded-md border border-white/10 bg-[#0d0a18] px-3 text-xs text-white outline-none focus:border-accent"
                />
              </label>
            )}

            {period === "year" && (
              <label className="flex items-center gap-2 text-xs text-[#9e98b6]">
                <Calendar className="h-4 w-4 text-accent" />
                <input
                  type="number"
                  min={2024}
                  max={2100}
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="h-9 w-28 rounded-md border border-white/10 bg-[#0d0a18] px-3 text-xs text-white outline-none focus:border-accent tabular-nums"
                />
              </label>
            )}

            {period === "custom" && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9e98b6]">
                <label className="flex items-center gap-1.5">
                  <span>{t("admin.analytics.from")}</span>
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-9 rounded-md border border-white/10 bg-[#0d0a18] px-3 text-xs text-white outline-none focus:border-accent"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>{t("admin.analytics.to")}</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-9 rounded-md border border-white/10 bg-[#0d0a18] px-3 text-xs text-white outline-none focus:border-accent"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </AdminSection>

      {loading && !data ? (
        <AdminLoadingState label={t("common.loading")} />
      ) : !summary ? (
        <AdminEmptyState title={t("admin.analytics.noData")} />
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <AdminStatCard
              label={t("admin.analytics.kpi.salesCount")}
              value={summary.totalOrdersCount}
              description={`${summary.skinOrdersCount} skins · ${summary.raffleOrdersCount} chances · ${t("admin.analytics.avgTicket")}: $${summary.averageOrderValueUsd.toFixed(2)}`}
              icon={ShoppingBag}
            />

            <AdminStatCard
              label={t("admin.analytics.kpi.totalRevenue")}
              value={`$${summary.totalRevenueUsd.toLocaleString()} USD`}
              description={`Skins: $${summary.skinRevenueUsd.toLocaleString()} · Chances: $${summary.raffleRevenueUsd.toLocaleString()}`}
              tone="accent"
              icon={DollarSign}
            />

            <AdminStatCard
              label={t("admin.analytics.kpi.declaredCost")}
              value={`$${summary.declaredCostUsd.toLocaleString()} USD`}
              description={t("admin.analytics.itemsDeclaredRatio", {
                declared: summary.declaredItemsCount,
                total: summary.totalItemsSoldCount,
              })}
              tone="blue"
              icon={Package}
            />

            <AdminStatCard
              label={t("admin.analytics.kpi.profitAndMargin")}
              value={`${summary.totalProfitUsd >= 0 ? "+" : ""}$${summary.totalProfitUsd.toLocaleString()} USD`}
              description={t("admin.analytics.declaredMarginHint", {
                margin: summary.declaredMarginPercent.toFixed(1),
                overall: summary.overallMarginPercent.toFixed(1),
              })}
              tone={summary.totalProfitUsd >= 0 ? "green" : "yellow"}
              icon={TrendingUp}
            />

            <button
              type="button"
              onClick={() => setUndeclaredModalOpen(true)}
              className="group rounded-lg border border-amber-500/25 bg-[#141124] p-4 text-left transition-colors hover:border-amber-400/55 hover:bg-[#19152d] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#9e98b6]">
                    {t("admin.analytics.kpi.undeclared")}
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-amber-300 tabular-nums">
                    {summary.undeclaredOrdersCount}
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-500/25 bg-amber-500/10 text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-amber-200/80">
                <span>
                  {t("admin.analytics.undeclaredItemsHint", {
                    items: summary.undeclaredItemsCount,
                  })}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          </div>

          {/* Chart Section */}
          <AdminSection className="space-y-4">
            <div className="flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">
                  {t("admin.analytics.chartTitle")}
                </h2>
                <p className="mt-0.5 text-xs text-[#9e98b6]">
                  {hoveredPoint
                    ? `${hoveredPoint.label} — ${t("admin.analytics.chartRevenue")}: $${hoveredPoint.revenueUsd.toFixed(2)} · ${t("admin.analytics.chartCost")}: $${hoveredPoint.costUsd.toFixed(2)} · ${t("admin.analytics.chartProfit")}: $${hoveredPoint.profitUsd.toFixed(2)} (${hoveredPoint.ordersCount} ${t("admin.analytics.ordersShort")})`
                    : t("admin.analytics.chartSubtitle")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-3 text-[11px] text-[#c2bdd6]">
                  {chartMode === "amounts" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
                        {t("admin.analytics.chartRevenue")}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                        {t("admin.analytics.chartCost")}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                        {t("admin.analytics.chartProfit")}
                      </span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
                      {t("admin.analytics.kpi.salesCount")}
                    </span>
                  )}
                </div>

                <div className="inline-flex rounded-md border border-white/10 bg-[#0d0a18] p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMode("amounts")}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      chartMode === "amounts" ? "bg-accent text-white" : "text-[#9e98b6] hover:text-white"
                    }`}
                  >
                    USD
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("orders")}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      chartMode === "orders" ? "bg-accent text-white" : "text-[#9e98b6] hover:text-white"
                    }`}
                  >
                    {t("admin.analytics.ordersShort")}
                  </button>
                </div>
              </div>
            </div>

            {data.series.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#9e98b6]">
                {t("admin.analytics.noData")}
              </div>
            ) : (
              <div className="overflow-x-auto pb-2 custom-scrollbar">
                <div className="flex h-64 min-w-[600px] items-end gap-1.5 rounded-lg border border-white/[0.05] bg-[#0d0a18] px-4 pt-6 pb-3">
                  {data.series.map((point) => {
                    const revPct = Math.max(2, Math.round((point.revenueUsd / maxChartValue) * 100));
                    const costPct = Math.max(2, Math.round((point.costUsd / maxChartValue) * 100));
                    const profitPct = Math.max(
                      2,
                      Math.round((Math.max(0, point.profitUsd) / maxChartValue) * 100),
                    );
                    const ordersPct = Math.max(2, Math.round((point.ordersCount / maxChartValue) * 100));

                    return (
                      <div
                        key={point.key}
                        onMouseEnter={() => setHoveredPoint(point)}
                        onMouseLeave={() => setHoveredPoint(null)}
                        className="group flex flex-1 min-w-[18px] h-full flex-col items-center justify-end gap-2"
                      >
                        <div className="flex w-full flex-1 items-end justify-center gap-0.5 rounded px-0.5 transition-colors group-hover:bg-white/[0.04]">
                          {chartMode === "amounts" ? (
                            <>
                              <div
                                style={{ height: point.revenueUsd > 0 ? `${revPct}%` : "2px" }}
                                className={`w-1.5 sm:w-2 rounded-t transition-all ${
                                  point.revenueUsd > 0 ? "bg-accent" : "bg-white/10"
                                }`}
                              />
                              <div
                                style={{ height: point.costUsd > 0 ? `${costPct}%` : "2px" }}
                                className={`w-1.5 sm:w-2 rounded-t transition-all ${
                                  point.costUsd > 0 ? "bg-sky-400" : "bg-white/10"
                                }`}
                              />
                              <div
                                style={{ height: point.profitUsd > 0 ? `${profitPct}%` : "2px" }}
                                className={`w-1.5 sm:w-2 rounded-t transition-all ${
                                  point.profitUsd > 0
                                    ? "bg-emerald-400"
                                    : point.profitUsd < 0
                                      ? "bg-rose-400"
                                      : "bg-white/10"
                                }`}
                              />
                            </>
                          ) : (
                            <div
                              style={{ height: point.ordersCount > 0 ? `${ordersPct}%` : "2px" }}
                              className={`w-2.5 sm:w-3.5 rounded-t transition-all ${
                                point.ordersCount > 0 ? "bg-accent" : "bg-white/10"
                              }`}
                            />
                          )}
                        </div>
                        <span className="truncate max-w-full text-[10px] font-mono text-[#8e88a6] tabular-nums">
                          {point.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </AdminSection>
        </>
      )}

      {/* Undeclared Orders Modal */}
      {undeclaredModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="fixed inset-0 bg-black/80"
              onClick={() => setUndeclaredModalOpen(false)}
              aria-hidden="true"
            />
            <div
              className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141124] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {t("admin.analytics.undeclaredModalTitle")}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9e98b6]">
                    {t("admin.analytics.undeclaredModalDesc")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUndeclaredModalOpen(false)}
                  className="rounded-md border border-white/10 bg-[#1c1833] p-2 text-[#c2bdd6] hover:text-white cursor-pointer"
                  aria-label={t("common.close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
                {!data || data.undeclaredOrders.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#9e98b6]">
                    {t("admin.analytics.noUndeclaredOrders")}
                  </div>
                ) : (
                  data.undeclaredOrders.map((order) => (
                    <button
                      key={order.orderId}
                      type="button"
                      onClick={() => {
                        setUndeclaredModalOpen(false);
                        router.push(
                          `${localizePath("/admin/panel/orders/purchase")}?id=${order.orderId}&tab=items`,
                        );
                      }}
                      className="group flex w-full items-center justify-between gap-4 rounded-lg border border-white/[0.07] bg-[#1a1630] p-3.5 text-left transition-colors hover:border-accent/50 hover:bg-[#221d3d] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {order.buyerAvatar ? (
                          <img
                            src={order.buyerAvatar}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-md border border-white/10 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#120f22] text-[#9e98b6]">
                            <UserRound className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-white tabular-nums">
                              #{order.orderId.slice(0, 8)}
                            </span>
                            <span className="truncate text-xs font-medium text-[#c2bdd6]">
                              {order.buyerName}
                            </span>
                            <AdminBadge tone="warning">
                              {order.undeclaredItemsCount}/{order.totalItemsCount}{" "}
                              {t("admin.analytics.undeclaredShort")}
                            </AdminBadge>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-[#8e88a6]">
                            {dateFormatter.format(new Date(order.createdAt))} ·{" "}
                            {order.undeclaredItemNames.slice(0, 2).join(", ")}
                            {order.undeclaredItemNames.length > 2
                              ? ` +${order.undeclaredItemNames.length - 2}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-semibold text-emerald-400 tabular-nums">
                          ${order.totalPriceUsd.toLocaleString()}
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#9e98b6] transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </AdminPage>
  );
}
