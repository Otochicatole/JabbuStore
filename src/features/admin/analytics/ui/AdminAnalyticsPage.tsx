"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CreditCard,
  DollarSign,
  Layers,
  Package,
  PieChart,
  RefreshCw,
  ShoppingBag,
  Table2,
  TrendingUp,
  Trophy,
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
  AdminPage,
  AdminSection,
  AdminStatCard,
} from "@/features/admin/ui/AdminShell";

type AnalyticsPeriod = "day" | "month" | "year" | "custom";
type ChartViewType = "bars" | "line" | "cumulative" | "table";
type SeriesKey = "revenue" | "cost" | "profit";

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
  profitBreakdown?: ProfitSourceBreakdown[];
  paymentMethodBreakdown?: PaymentMethodBreakdown[];
  topProfitableItems?: TopProfitableItem[];
}

interface ProfitSourceBreakdown {
  source: "resell_youpin" | "bot_stock" | "user_listings" | "raffles";
  ordersCount: number;
  itemsCount: number;
  declaredItemsCount: number;
  revenueUsd: number;
  costUsd: number;
  profitUsd: number;
  marginPercent: number;
  profitSharePercent: number;
}

interface PaymentMethodBreakdown {
  method: string;
  ordersCount: number;
  revenueUsd: number;
  revenueSharePercent: number;
}

interface TopProfitableItem {
  name: string;
  unitsSold: number;
  declaredUnits: number;
  revenueUsd: number;
  costUsd: number;
  profitUsd: number;
  marginPercent: number;
}

const PROFIT_SOURCE_STYLES: Record<
  ProfitSourceBreakdown["source"],
  {
    bar: string;
    dot: string;
    badge: string;
    border: string;
  }
> = {
  resell_youpin: {
    bar: "bg-gradient-to-r from-[#d946ef] to-[#a855f7]",
    dot: "bg-[#d946ef]",
    badge: "bg-[#d946ef]/15 text-[#f0abfc] border-[#d946ef]/30",
    border: "border-[#d946ef]/20",
  },
  bot_stock: {
    bar: "bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9]",
    dot: "bg-[#38bdf8]",
    badge: "bg-[#38bdf8]/15 text-[#7dd3fc] border-[#38bdf8]/30",
    border: "border-[#38bdf8]/20",
  },
  user_listings: {
    bar: "bg-gradient-to-r from-[#f59e0b] to-[#fbbf24]",
    dot: "bg-[#f59e0b]",
    badge: "bg-[#f59e0b]/15 text-[#fcd34d] border-[#f59e0b]/30",
    border: "border-[#f59e0b]/20",
  },
  raffles: {
    bar: "bg-gradient-to-r from-[#10b981] to-[#34d399]",
    dot: "bg-[#10b981]",
    badge: "bg-[#10b981]/15 text-[#6ee7b7] border-[#10b981]/30",
    border: "border-[#10b981]/20",
  },
};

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

  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    revenue: true,
    cost: true,
    profit: true,
  });
  const [chartView, setChartView] = useState<ChartViewType>("bars");
  const [hoveredPoint, setHoveredPoint] = useState<AnalyticsSeriesPoint | null>(null);

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };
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

  const cumulativeSeries = useMemo<AnalyticsSeriesPoint[]>(() => {
    if (!data?.series.length) return [];
    let accRev = 0;
    let accCost = 0;
    let accProfit = 0;
    let accOrders = 0;
    return data.series.map((p) => {
      accRev += p.revenueUsd;
      accCost += p.costUsd;
      accProfit += p.profitUsd;
      accOrders += p.ordersCount;
      return {
        ...p,
        revenueUsd: Number(accRev.toFixed(2)),
        costUsd: Number(accCost.toFixed(2)),
        profitUsd: Number(accProfit.toFixed(2)),
        ordersCount: accOrders,
      };
    });
  }, [data]);

  const activeLineSeries = chartView === "cumulative" ? cumulativeSeries : (data?.series ?? []);

  const maxChartValue = useMemo(() => {
    const src = chartView === "cumulative" ? cumulativeSeries : (data?.series ?? []);
    if (!src.length) return 1;
    return Math.max(
      1,
      ...src.map((p) =>
        Math.max(
          visibleSeries.revenue ? p.revenueUsd : 0,
          visibleSeries.cost ? p.costUsd : 0,
          visibleSeries.profit ? Math.abs(p.profitUsd) : 0,
        ),
      ),
    );
  }, [data, cumulativeSeries, visibleSeries, chartView]);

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
        <div className="space-y-6 animate-pulse" aria-busy="true">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.07] bg-[#141124] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2.5 flex-1">
                    <div className="h-3 w-24 rounded bg-white/[0.08]" />
                    <div className="h-7 w-32 rounded bg-white/[0.12]" />
                  </div>
                  <div className="h-9 w-9 rounded-md bg-white/[0.07]" />
                </div>
                <div className="flex gap-1.5">
                  <div className="h-5 w-20 rounded bg-white/[0.06]" />
                  <div className="h-5 w-20 rounded bg-white/[0.06]" />
                </div>
                <div className="h-3 w-3/4 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>

          <AdminSection className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
              <div className="space-y-2">
                <div className="h-4 w-56 rounded bg-white/[0.1]" />
                <div className="h-3 w-72 rounded bg-white/[0.06]" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-7 w-44 rounded-md bg-white/[0.07]" />
                <div className="h-7 w-52 rounded-md bg-white/[0.07]" />
              </div>
            </div>
            <div className="h-64 w-full rounded-lg border border-white/[0.05] bg-[#0d0a18] p-4 flex items-end gap-2">
              {[42, 65, 38, 85, 55, 72, 30, 92, 60, 48, 78, 50].map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className="flex-1 rounded-t bg-white/[0.07]"
                />
              ))}
            </div>
          </AdminSection>

          <AdminSection className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-4 w-52 rounded bg-white/[0.1]" />
                <div className="h-3 w-64 rounded bg-white/[0.06]" />
              </div>
              <div className="h-10 w-32 rounded-lg bg-white/[0.07]" />
            </div>
            <div className="h-3.5 w-full rounded-full bg-white/[0.07]" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-40 rounded-xl border border-white/[0.07] bg-[#120d1d]/80 p-4 space-y-3"
                >
                  <div className="flex justify-between">
                    <div className="h-4 w-28 rounded bg-white/[0.09]" />
                    <div className="h-5 w-12 rounded bg-white/[0.08]" />
                  </div>
                  <div className="h-6 w-24 rounded bg-white/[0.12]" />
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06]" />
                  <div className="h-8 w-full rounded bg-white/[0.05]" />
                </div>
              ))}
            </div>
          </AdminSection>
        </div>
      ) : !summary ? (
        <AdminEmptyState title={t("admin.analytics.noData")} />
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {(() => {
              const totalOrders = summary.totalOrdersCount || 0;
              const skinOrdersPct = totalOrders > 0 ? (summary.skinOrdersCount / totalOrders) * 100 : 0;
              const raffleOrdersPct = totalOrders > 0 ? (summary.raffleOrdersCount / totalOrders) * 100 : 0;

              const totalRev = summary.totalRevenueUsd || 0;
              const skinRevPct = totalRev > 0 ? (summary.skinRevenueUsd / totalRev) * 100 : 0;
              const raffleRevPct = totalRev > 0 ? (summary.raffleRevenueUsd / totalRev) * 100 : 0;

              const declaredPct =
                summary.totalItemsSoldCount > 0
                  ? (summary.declaredItemsCount / summary.totalItemsSoldCount) * 100
                  : 0;
              const undeclaredItemsPct =
                summary.totalItemsSoldCount > 0
                  ? (summary.undeclaredItemsCount / summary.totalItemsSoldCount) * 100
                  : 0;
              const undeclaredOrdersPct =
                summary.skinOrdersCount > 0
                  ? (summary.undeclaredOrdersCount / summary.skinOrdersCount) * 100
                  : 0;

              const activeProfitSources = (data.profitBreakdown ?? []).filter(
                (item) => item.ordersCount > 0 || item.profitSharePercent > 0,
              );

              return (
                <>
                  <AdminStatCard
                    label={t("admin.analytics.kpi.salesCount")}
                    value={summary.totalOrdersCount}
                    description={
                      <div className="space-y-1.5 tabular-nums">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-[#c7c0dc]">
                            Skins {summary.skinOrdersCount} ({skinOrdersPct.toFixed(1)}%)
                          </span>
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] text-emerald-300">
                            Chances {summary.raffleOrdersCount} ({raffleOrdersPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div>
                          {t("admin.analytics.avgTicket")}: ${summary.averageOrderValueUsd.toFixed(2)}
                        </div>
                      </div>
                    }
                    icon={ShoppingBag}
                  />

                  <AdminStatCard
                    label={t("admin.analytics.kpi.totalRevenue")}
                    value={`$${summary.totalRevenueUsd.toLocaleString()} USD`}
                    description={
                      <div className="space-y-1.5 tabular-nums">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-[#c7c0dc]">
                            Skins {skinRevPct.toFixed(1)}%
                          </span>
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] text-emerald-300">
                            Chances {raffleRevPct.toFixed(1)}%
                          </span>
                        </div>
                        <div>
                          Skins: ${summary.skinRevenueUsd.toLocaleString()} · Chances: ${summary.raffleRevenueUsd.toLocaleString()}
                        </div>
                      </div>
                    }
                    tone="accent"
                    icon={DollarSign}
                  />

                  <AdminStatCard
                    label={t("admin.analytics.kpi.declaredCost")}
                    value={`$${summary.declaredCostUsd.toLocaleString()} USD`}
                    description={
                      <div className="space-y-1.5 tabular-nums">
                        <div className="flex items-center gap-2">
                          <span>
                            {t("admin.analytics.itemsDeclaredRatio", {
                              declared: summary.declaredItemsCount,
                              total: summary.totalItemsSoldCount,
                            })}
                          </span>
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-sky-300">
                            {declaredPct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-white/5">
                          <div
                            className="h-full rounded-full bg-sky-400"
                            style={{ width: `${Math.min(Math.max(declaredPct, 0), 100)}%` }}
                          />
                        </div>
                      </div>
                    }
                    tone="blue"
                    icon={Package}
                  />

                  <AdminStatCard
                    label={t("admin.analytics.kpi.profitAndMargin")}
                    value={`${summary.totalProfitUsd >= 0 ? "+" : ""}$${summary.totalProfitUsd.toLocaleString()} USD`}
                    description={
                      <div className="space-y-1.5 tabular-nums">
                        <div>
                          {t("admin.analytics.declaredMarginHint", {
                            margin: summary.declaredMarginPercent.toFixed(1),
                            overall: summary.overallMarginPercent.toFixed(1),
                          })}
                        </div>
                        {activeProfitSources.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {activeProfitSources.map((src) => {
                              const style = PROFIT_SOURCE_STYLES[src.source];
                              return (
                                <span
                                  key={src.source}
                                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                                  {t(`admin.analytics.source.${src.source}`)}: {src.profitSharePercent.toFixed(1)}%
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    }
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
                        <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                          <p className="text-xl font-semibold tracking-tight text-amber-300">
                            {summary.undeclaredOrdersCount}
                          </p>
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
                            {undeclaredOrdersPct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-500/25 bg-amber-500/10 text-amber-300">
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-amber-200/80 tabular-nums">
                      <span>
                        {t("admin.analytics.undeclaredItemsHint", {
                          items: summary.undeclaredItemsCount,
                        })}{" "}
                        ({undeclaredItemsPct.toFixed(1)}%)
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                </>
              );
            })()}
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
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {(
                    [
                      {
                        key: "revenue",
                        label: t("admin.analytics.chartRevenue"),
                        dotClass: "bg-accent",
                        activeClass: "border-accent/40 bg-accent/10 text-white",
                      },
                      {
                        key: "cost",
                        label: t("admin.analytics.chartCost"),
                        dotClass: "bg-sky-400",
                        activeClass: "border-sky-400/40 bg-sky-400/10 text-white",
                      },
                      {
                        key: "profit",
                        label: t("admin.analytics.chartProfit"),
                        dotClass: "bg-emerald-400",
                        activeClass: "border-emerald-400/40 bg-emerald-400/10 text-white",
                      },
                    ] as const
                  ).map((item) => {
                    const active = visibleSeries[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleSeries(item.key)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-medium transition-all cursor-pointer ${
                          active
                            ? item.activeClass
                            : "border-white/5 bg-transparent text-[#6f688a] opacity-55 line-through hover:opacity-80"
                        }`}
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-sm transition-opacity ${item.dotClass} ${
                            active ? "opacity-100" : "opacity-40"
                          }`}
                        />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex rounded-md border border-white/10 bg-[#0d0a18] p-0.5">
                  {(
                    [
                      { id: "bars", icon: BarChart3, label: t("admin.analytics.chartView.bars") },
                      { id: "line", icon: Activity, label: t("admin.analytics.chartView.line") },
                      { id: "cumulative", icon: TrendingUp, label: t("admin.analytics.chartView.cumulative") },
                      { id: "table", icon: Table2, label: t("admin.analytics.chartView.table") },
                    ] as const
                  ).map((view) => {
                    const ViewIcon = view.icon;
                    const active = chartView === view.id;
                    return (
                      <button
                        key={view.id}
                        type="button"
                        onClick={() => setChartView(view.id)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active ? "bg-accent text-white" : "text-[#9e98b6] hover:text-white"
                        }`}
                      >
                        <ViewIcon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{view.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {data.series.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#9e98b6]">
                {t("admin.analytics.noData")}
              </div>
            ) : chartView === "bars" ? (
              <div className="w-full overflow-x-auto rounded-lg border border-white/[0.05] bg-[#0d0a18] custom-scrollbar">
                <div className="flex h-64 min-w-full w-max md:w-full items-end gap-1.5 px-3 sm:px-4 pt-6 pb-3">
                  {data.series.map((point) => {
                    const revPct = Math.max(2, Math.round((point.revenueUsd / maxChartValue) * 100));
                    const costPct = Math.max(2, Math.round((point.costUsd / maxChartValue) * 100));
                    const profitPct = Math.max(
                      2,
                      Math.round((Math.max(0, point.profitUsd) / maxChartValue) * 100),
                    );

                    return (
                      <div
                        key={point.key}
                        onMouseEnter={() => setHoveredPoint(point)}
                        onMouseLeave={() => setHoveredPoint(null)}
                        onClick={() => setHoveredPoint(point)}
                        className="group flex w-8 md:w-auto md:flex-1 md:min-w-[20px] shrink-0 h-full flex-col items-center justify-end gap-2 cursor-pointer"
                      >
                        <div className="flex w-full flex-1 items-end justify-center gap-0.5 rounded px-0.5 transition-colors group-hover:bg-white/[0.04]">
                          {visibleSeries.revenue && (
                            <div
                              style={{ height: point.revenueUsd > 0 ? `${revPct}%` : "2px" }}
                              className={`w-1.5 sm:w-2 rounded-t transition-all ${
                                point.revenueUsd > 0 ? "bg-accent" : "bg-white/10"
                              }`}
                            />
                          )}
                          {visibleSeries.cost && (
                            <div
                              style={{ height: point.costUsd > 0 ? `${costPct}%` : "2px" }}
                              className={`w-1.5 sm:w-2 rounded-t transition-all ${
                                point.costUsd > 0 ? "bg-sky-400" : "bg-white/10"
                              }`}
                            />
                          )}
                          {visibleSeries.profit && (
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
                          )}
                        </div>
                        <span className="whitespace-nowrap text-[9px] sm:text-[10px] font-mono text-[#8e88a6] tabular-nums">
                          {point.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : chartView === "line" || chartView === "cumulative" ? (
              (() => {
                const svgW = 800;
                const svgH = 220;
                const padTop = 14;
                const padBottom = 10;
                const plotH = svgH - padTop - padBottom;
                const n = activeLineSeries.length;
                const getX = (idx: number) => (n <= 1 ? svgW / 2 : (idx / (n - 1)) * svgW);
                const getY = (val: number) =>
                  padTop + plotH - (Math.max(0, val) / maxChartValue) * plotH;

                const buildLinePath = (vals: number[]) =>
                  vals
                    .map((v, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(2)} ${getY(v).toFixed(2)}`)
                    .join(" ");

                const buildAreaPath = (vals: number[]) => {
                  if (vals.length === 0) return "";
                  const line = buildLinePath(vals);
                  return `${line} L ${getX(vals.length - 1).toFixed(2)} ${(padTop + plotH).toFixed(2)} L ${getX(0).toFixed(2)} ${(padTop + plotH).toFixed(2)} Z`;
                };

                const revValues = activeLineSeries.map((p) => p.revenueUsd);
                const costValues = activeLineSeries.map((p) => p.costUsd);
                const profitValues = activeLineSeries.map((p) => Math.max(0, p.profitUsd));

                const yTicks = [1, 0.66, 0.33, 0];
                const labelStep = Math.max(1, Math.ceil(n / 6));

                return (
                  <div className="rounded-lg border border-white/[0.05] bg-[#0d0a18] p-3 sm:p-4 space-y-2 overflow-hidden">
                    <div className="relative flex h-52 sm:h-60 gap-2 sm:gap-3">
                      <div className="flex flex-col justify-between py-2 text-right text-[9px] sm:text-[10px] font-mono text-[#787196] tabular-nums select-none shrink-0">
                        {yTicks.map((ratio) => {
                          const val = maxChartValue * ratio;
                          return (
                            <span key={ratio}>
                              {`$${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(0)}`}
                            </span>
                          );
                        })}
                      </div>

                      <div className="relative flex-1 min-w-0">
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          preserveAspectRatio="none"
                          className="h-full w-full overflow-visible"
                        >
                          <defs>
                            <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#d946ef" stopOpacity="0.32" />
                              <stop offset="100%" stopColor="#d946ef" stopOpacity="0.0" />
                            </linearGradient>
                            <linearGradient id="costAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                            </linearGradient>
                            <linearGradient id="profitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#34d399" stopOpacity="0.26" />
                              <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {yTicks.map((ratio) => {
                            const y = padTop + plotH * (1 - ratio);
                            return (
                              <line
                                key={ratio}
                                x1={0}
                                x2={svgW}
                                y1={y}
                                y2={y}
                                stroke="rgba(255,255,255,0.06)"
                                strokeDasharray="4 4"
                                vectorEffect="non-scaling-stroke"
                              />
                            );
                          })}

                          {visibleSeries.revenue && (
                            <>
                              <path d={buildAreaPath(revValues)} fill="url(#revAreaGrad)" />
                              <path
                                d={buildLinePath(revValues)}
                                fill="none"
                                stroke="#d946ef"
                                strokeWidth={2.2}
                                vectorEffect="non-scaling-stroke"
                              />
                            </>
                          )}
                          {visibleSeries.cost && (
                            <>
                              <path d={buildAreaPath(costValues)} fill="url(#costAreaGrad)" />
                              <path
                                d={buildLinePath(costValues)}
                                fill="none"
                                stroke="#38bdf8"
                                strokeWidth={2}
                                vectorEffect="non-scaling-stroke"
                              />
                            </>
                          )}
                          {visibleSeries.profit && (
                            <>
                              <path d={buildAreaPath(profitValues)} fill="url(#profitAreaGrad)" />
                              <path
                                d={buildLinePath(profitValues)}
                                fill="none"
                                stroke="#34d399"
                                strokeWidth={2.2}
                                vectorEffect="non-scaling-stroke"
                              />
                            </>
                          )}
                        </svg>

                        {/* Interactive hover/tap columns */}
                        <div className="absolute inset-0 flex">
                          {activeLineSeries.map((point) => {
                            const isHovered = hoveredPoint?.key === point.key;
                            return (
                              <div
                                key={point.key}
                                onMouseEnter={() => setHoveredPoint(point)}
                                onMouseLeave={() => setHoveredPoint(null)}
                                onClick={() => setHoveredPoint(point)}
                                className="relative flex-1 h-full cursor-crosshair"
                              >
                                {isHovered && (
                                  <div className="absolute inset-y-2 left-1/2 w-px -translate-x-1/2 bg-white/30" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between gap-1 pl-8 sm:pl-10 text-[9px] sm:text-[10px] font-mono text-[#8e88a6] tabular-nums">
                      {activeLineSeries.map((point, idx) =>
                        idx % labelStep === 0 || idx === n - 1 ? (
                          <span key={point.key} className="whitespace-nowrap">{point.label}</span>
                        ) : null,
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="overflow-x-auto rounded-lg border border-white/[0.06] bg-[#0d0a18] max-h-80 overflow-y-auto custom-scrollbar">
                <table className="w-full min-w-[520px] text-left text-xs tabular-nums">
                  <thead className="sticky top-0 bg-[#141024] text-[11px] uppercase tracking-wider text-[#9e98b6] border-b border-white/[0.06]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">{t("admin.analytics.tableDate")}</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">{t("admin.analytics.ordersShort")}</th>
                      {visibleSeries.revenue && (
                        <th className="px-3.5 py-2.5 font-semibold text-right">{t("admin.analytics.chartRevenue")}</th>
                      )}
                      {visibleSeries.cost && (
                        <th className="px-3.5 py-2.5 font-semibold text-right">{t("admin.analytics.chartCost")}</th>
                      )}
                      {visibleSeries.profit && (
                        <th className="px-3.5 py-2.5 font-semibold text-right">{t("admin.analytics.chartProfit")}</th>
                      )}
                      <th className="px-3.5 py-2.5 font-semibold text-right">{t("admin.analytics.tableMargin")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {data.series.map((point) => {
                      const margin =
                        point.revenueUsd > 0 ? (point.profitUsd / point.revenueUsd) * 100 : 0;
                      return (
                        <tr
                          key={point.key}
                          onMouseEnter={() => setHoveredPoint(point)}
                          onMouseLeave={() => setHoveredPoint(null)}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="px-3.5 py-2 font-mono text-[#c2bdd6]">{point.label}</td>
                          <td className="px-3.5 py-2 text-right text-white">{point.ordersCount}</td>
                          {visibleSeries.revenue && (
                            <td className="px-3.5 py-2 text-right text-white font-medium">
                              ${point.revenueUsd.toFixed(2)}
                            </td>
                          )}
                          {visibleSeries.cost && (
                            <td className="px-3.5 py-2 text-right text-sky-300">
                              ${point.costUsd.toFixed(2)}
                            </td>
                          )}
                          {visibleSeries.profit && (
                            <td
                              className={`px-3.5 py-2 text-right font-semibold ${
                                point.profitUsd > 0
                                  ? "text-emerald-300"
                                  : point.profitUsd < 0
                                    ? "text-rose-300"
                                    : "text-[#8e88a6]"
                              }`}
                            >
                              {point.profitUsd >= 0 ? "+" : ""}${point.profitUsd.toFixed(2)}
                            </td>
                          )}
                          <td className="px-3.5 py-2 text-right text-[#9e98b6]">
                            {margin.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </AdminSection>

          {/* Profit Composition by Source */}
          <AdminSection className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d946ef]/30 bg-[#d946ef]/10 text-[#f0abfc]">
                  <PieChart className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    {t("admin.analytics.profitCompositionTitle")}
                  </h2>
                  <p className="text-xs text-[#9b94b4]">
                    {t("admin.analytics.profitCompositionSubtitle")}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-right">
                <span className="text-[11px] font-medium text-emerald-300/80 block">
                  {t("admin.analytics.kpi.profitAndMargin")}
                </span>
                <span className="text-sm font-bold text-emerald-300 tabular-nums">
                  {data.summary.totalProfitUsd >= 0 ? "+" : ""}$
                  {data.summary.totalProfitUsd.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  USD
                </span>
              </div>
            </div>

            {!data.profitBreakdown || data.profitBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#8e88a6]">
                {t("admin.analytics.noBreakdownData")}
              </p>
            ) : (
              <>
                {/* Proportional stacked bar */}
                <div className="space-y-2">
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-white/10 bg-[#120d1d] p-0.5 gap-0.5">
                    {data.profitBreakdown
                      .filter((entry) => entry.profitSharePercent > 0)
                      .map((entry) => {
                        const style = PROFIT_SOURCE_STYLES[entry.source];
                        return (
                          <div
                            key={entry.source}
                            className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                            style={{ width: `${Math.max(entry.profitSharePercent, 2)}%` }}
                            title={`${t(`admin.analytics.source.${entry.source}`)}: ${entry.profitSharePercent.toFixed(1)}%`}
                          />
                        );
                      })}
                  </div>
                </div>

                {/* Source cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {data.profitBreakdown.map((entry) => {
                    const style = PROFIT_SOURCE_STYLES[entry.source];
                    const isRaffle = entry.source === "raffles";
                    return (
                      <div
                        key={entry.source}
                        className={`flex flex-col justify-between rounded-xl border bg-[#120d1d]/80 p-4 space-y-3 ${style.border}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                            <span className="truncate text-sm font-semibold text-white">
                              {t(`admin.analytics.source.${entry.source}`)}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${style.badge}`}
                          >
                            {entry.profitSharePercent.toFixed(1)}%
                          </span>
                        </div>

                        <div>
                          <div className="text-xl font-bold text-white tabular-nums">
                            {entry.profitUsd >= 0 ? "+" : ""}$
                            {entry.profitUsd.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </div>
                          <p className="text-[11px] text-[#8e88a6]">
                            {entry.profitSharePercent.toFixed(1)}% {t("admin.analytics.profitShareLabel")}
                          </p>
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                          <div
                            className={`h-full rounded-full ${style.bar}`}
                            style={{ width: `${Math.min(Math.max(entry.profitSharePercent, 0), 100)}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-white/5 pt-2.5 text-[11px] text-[#9b94b4] tabular-nums">
                          <div>
                            <span className="text-[#787196]">{t("admin.analytics.revenueLabel")}: </span>
                            <span className="text-white/90 font-medium">
                              ${entry.revenueUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[#787196]">{t("admin.analytics.costLabel")}: </span>
                            <span className="text-white/90 font-medium">
                              ${entry.costUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div>
                            {t("admin.analytics.sourceOrdersItems", {
                              orders: entry.ordersCount,
                              items: entry.itemsCount,
                            })}
                          </div>
                          <div className="text-right font-medium text-emerald-300">
                            {t("admin.analytics.sourceMargin", {
                              margin: entry.marginPercent.toFixed(1),
                            })}
                          </div>
                          {!isRaffle && entry.itemsCount > 0 && (
                            <div className="col-span-2 text-[10px] text-[#787196]">
                              {t("admin.analytics.sourceDeclaredOf", {
                                declared: entry.declaredItemsCount,
                                total: entry.itemsCount,
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </AdminSection>

          {/* Payment Methods & Top Profitable Skins */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AdminSection className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-300">
                  <CreditCard className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    {t("admin.analytics.paymentMethodsTitle")}
                  </h2>
                  <p className="text-xs text-[#9b94b4]">
                    {t("admin.analytics.paymentMethodsSubtitle")}
                  </p>
                </div>
              </div>

              {!data.paymentMethodBreakdown || data.paymentMethodBreakdown.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8e88a6]">
                  {t("admin.analytics.noBreakdownData")}
                </p>
              ) : (
                <div className="space-y-3">
                  {data.paymentMethodBreakdown.map((pm) => (
                    <div
                      key={pm.method}
                      className="rounded-xl border border-white/10 bg-[#120d1d]/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Layers className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          <span className="truncate text-sm font-semibold text-white">
                            {pm.method}
                          </span>
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-[#9b94b4] tabular-nums">
                            {pm.ordersCount}
                          </span>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-sm font-bold text-white">
                            ${pm.revenueUsd.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                          <span className="ml-2 text-xs font-semibold text-sky-300">
                            {pm.revenueSharePercent.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                          style={{ width: `${Math.min(Math.max(pm.revenueSharePercent, 2), 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminSection>

            <AdminSection className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300">
                  <Trophy className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    {t("admin.analytics.topItemsTitle")}
                  </h2>
                  <p className="text-xs text-[#9b94b4]">
                    {t("admin.analytics.topItemsSubtitle")}
                  </p>
                </div>
              </div>

              {!data.topProfitableItems || data.topProfitableItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8e88a6]">
                  {t("admin.analytics.noBreakdownData")}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.topProfitableItems.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#120d1d]/70 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/5 text-xs font-bold text-[#b8b0d0] tabular-nums">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[#8e88a6] tabular-nums">
                            {t("admin.analytics.topItemsUnits", {
                              units: item.unitsSold,
                              declared: item.declaredUnits,
                            })}{" "}
                            · {t("admin.analytics.revenueLabel")}: ${item.revenueUsd.toFixed(2)} · {t("admin.analytics.costLabel")}: ${item.costUsd.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-sm font-bold text-emerald-300">
                          {item.profitUsd >= 0 ? "+" : ""}$
                          {item.profitUsd.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <div className="text-[11px] font-medium text-emerald-400/80">
                          {item.marginPercent.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminSection>
          </div>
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
