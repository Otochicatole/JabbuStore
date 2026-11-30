import { MessageSquare, Plus, RefreshCw } from "lucide-react";

import type { TranslationParams } from "@/shared/i18n/types";

type Translate = (key: string, params?: TranslationParams) => string;

export function TicketPageHeader({
  loading,
  totalUnreadCount = 0,
  onNewTicket,
  onRefresh,
  t,
}: {
  loading: boolean;
  totalUnreadCount?: number;
  onNewTicket: () => void;
  onRefresh: () => void;
  t: Translate;
}) {
  return (
    <div className="mb-3 sm:mb-4 flex shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-white/[0.07] pb-3 sm:pb-3.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {t("nav.tickets")}
              </h1>
              {totalUnreadCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/35 bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-fuchsia-200 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  {totalUnreadCount} {t("tickets.unreadFilter")}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#a59ec0] mt-0.5">
              {t("tickets.pageDescription")}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#18142b] px-3.5 text-xs font-semibold text-[#dfd9f2] hover:border-white/20 hover:bg-[#211c3a] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-accent" : ""}`} />
          <span>{t("common.refresh")}</span>
        </button>

        <button
          type="button"
          onClick={onNewTicket}
          className="inline-flex h-10 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent/90 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t("tickets.openTicket")}</span>
        </button>
      </div>
    </div>
  );
}
