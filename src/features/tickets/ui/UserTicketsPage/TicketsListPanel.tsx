import {
  AlertCircle,
  Image as ImageIcon,
  MessageSquare,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import type { OrderTicket } from "@/features/tickets/domain/types";
import type { TranslationParams } from "@/shared/i18n/types";

import type { TicketStatusFilter } from "./useUserTickets";

type Translate = (key: string, params?: TranslationParams) => string;

interface TicketsListPanelProps {
  filteredTickets: OrderTicket[];
  loading: boolean;
  locale: string;
  search: string;
  selectedTicketId?: string;
  statusCounts: Record<TicketStatusFilter, number>;
  statusFilter: TicketStatusFilter;
  onSearchChange: (value: string) => void;
  onSelectTicket: (ticket: OrderTicket) => void;
  onStatusFilterChange: (status: TicketStatusFilter) => void;
  t: Translate;
}

function formatCompactTime(isoDate: string, locale: string): string {
  const target = new Date(isoDate);
  const now = new Date();
  const isSameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();

  const dateLocale = locale === "br" ? "pt-BR" : locale === "es" ? "es-AR" : "en-US";
  if (isSameDay) {
    return target.toLocaleTimeString(dateLocale, {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return target.toLocaleDateString(dateLocale, {
    day: "2-digit",
    month: "2-digit",
  });
}

export function TicketsListPanel({
  filteredTickets,
  loading,
  locale,
  search,
  selectedTicketId,
  statusCounts,
  statusFilter,
  onSearchChange,
  onSelectTicket,
  onStatusFilterChange,
  t,
}: TicketsListPanelProps) {
  const statusTabs: { value: TicketStatusFilter; label: string }[] = [
    { value: "ALL", label: t("tickets.filterAll") },
    { value: "OPEN", label: t("tickets.status.open") },
    { value: "CLOSED", label: t("tickets.status.closed") },
  ];

  return (
    <div className="flex min-h-[380px] max-h-[calc(100dvh-210px)] min-w-0 flex-col overflow-hidden border-b border-white/[0.07] bg-[#141124] lg:min-h-0 lg:max-h-none lg:h-full lg:border-r lg:border-b-0">
      {/* Search + Non-Jumping Status Filter Bar */}
      <div className="shrink-0 space-y-2.5 border-b border-white/[0.07] bg-[#161229] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8d85a8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("tickets.searchUserPlaceholder")}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#0e0b1b] pr-8 pl-9 text-xs text-white placeholder:text-[#867ea3] outline-none focus:border-accent/50 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label={t("common.close")}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8d85a8] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex w-full items-center gap-1 rounded-lg border border-white/[0.07] bg-[#0e0b1b] p-1">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.value;
            const count = statusCounts[tab.value] ?? 0;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onStatusFilterChange(tab.value)}
                className={`inline-flex h-8 flex-auto items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-accent text-white shadow-sm"
                    : "text-[#a59ec0] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none tabular-nums ${
                    active ? "bg-black/25 text-white" : "bg-white/[0.07] text-[#c2bdd6]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ticket List Body */}
      {loading ? (
        <div
          className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-hidden"
          aria-busy="true"
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="flex items-start gap-3 p-3.5 animate-pulse">
              <div className="h-9 w-9 shrink-0 rounded-full bg-white/[0.08]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 w-3/4 rounded bg-white/[0.11]" />
                  <div className="h-2.5 w-10 rounded bg-white/[0.06]" />
                </div>
                <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="h-4 w-24 rounded bg-white/[0.07]" />
                  <div className="h-5 w-14 rounded-md bg-white/[0.07]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#1a1530] text-[#9b93b8]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-white">{t("tickets.noTickets")}</p>
          <p className="max-w-xs text-xs text-[#9b93b8] leading-relaxed">
            {t("tickets.noTicketsFiltered")}
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-y-auto custom-scrollbar">
          {filteredTickets.map((ticket) => {
            const isSelected = selectedTicketId === ticket.id;
            const lastMsg = ticket.lastMessage;
            const hasLastAttachments =
              Array.isArray(lastMsg?.attachments) && lastMsg.attachments.length > 0;
            const lastBody = lastMsg?.body?.trim() || "";
            const activityTime = lastMsg?.createdAt || ticket.updatedAt || ticket.createdAt;
            const isOpen = ticket.status === "OPEN";

            return (
              <button
                key={ticket.id}
                type="button"
                onClick={() => onSelectTicket(ticket)}
                className={`flex w-full cursor-pointer items-start gap-3 p-3.5 text-left transition-colors ${
                  isSelected
                    ? "bg-accent/14 ring-1 ring-inset ring-accent/35"
                    : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="relative mt-0.5 shrink-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/30 bg-accent/12 text-fuchsia-200">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <span
                    className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#141124] ${
                      isOpen ? "bg-emerald-400" : "bg-[#7a7396]"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-white">
                      {ticket.subject}
                    </p>
                    <time
                      dateTime={activityTime}
                      className="shrink-0 text-[11px] text-[#968eb2] tabular-nums"
                    >
                      {formatCompactTime(activityTime, locale)}
                    </time>
                  </div>

                  {lastMsg && (
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-1 truncate text-xs text-[#a59ec0]">
                        <span className="font-medium text-[#cec7e4]">
                          {lastMsg.senderType === "USER"
                            ? `${t("tickets.youPrefix")}:`
                            : `${t("tickets.supportLabel")}:`}
                        </span>
                        {lastBody ? (
                          <span className="truncate">{lastBody}</span>
                        ) : hasLastAttachments ? (
                          <span className="inline-flex items-center gap-1 text-fuchsia-200">
                            <ImageIcon className="h-3 w-3 shrink-0" />
                            {t("tickets.imageAttachmentPreview")}
                          </span>
                        ) : null}
                      </p>
                      {ticket.unreadCount > 0 && (
                        <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                          {ticket.unreadCount}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5 font-mono text-[#a39cb9] tabular-nums">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          ticket.order?.type === "SELL"
                            ? "bg-amber-500/12 text-amber-200"
                            : "bg-sky-500/12 text-sky-200"
                        }`}
                      >
                        {ticket.order?.type === "SELL" ? "Venta" : "Compra"}
                      </span>
                      <span>#{ticket.orderId.slice(0, 8)}</span>
                      {typeof ticket.order?.totalPrice === "number" && (
                        <span className="text-[#cbc4e2]">
                          · ${ticket.order.totalPrice.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        isOpen
                          ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
                          : "border-white/10 bg-white/[0.04] text-[#b4adc9]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isOpen ? "bg-emerald-400" : "bg-[#8f89a8]"
                        }`}
                      />
                      {isOpen ? t("tickets.status.open") : t("tickets.status.closed")}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TicketsError({ error }: { error: string }) {
  return (
    <div className="mb-4 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-200 flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
      <span>{error}</span>
    </div>
  );
}
