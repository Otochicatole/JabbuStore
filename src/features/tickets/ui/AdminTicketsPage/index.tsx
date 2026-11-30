"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Image as ImageIcon,
  MessageSquare,
  RefreshCw,
  X,
} from "lucide-react";
import { BACKEND_URL, fetchWithAuth } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { useLocalizedPath } from "@/shared/i18n/useLocalizedPath";
import type { OrderTicket, TicketStatus } from "../../domain/types";
import { getTicketSocket } from "../../infrastructure/ticketSocket";
import { TicketChat } from "../TicketChat";
import {
  AdminAlert,
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminHeader,
  AdminSearchInput,
} from "@/features/admin/ui/AdminShell";

function syncTicketQueryParamShallow(basePath: string, ticketId: string | null) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (ticketId) {
    params.set("ticket", ticketId);
  } else {
    params.delete("ticket");
  }
  const query = params.toString();
  const nextUrl = query ? `${basePath}?${query}` : basePath;
  window.history.replaceState(window.history.state, "", nextUrl);
}

function formatCompactTicketTime(isoDate: string, locale: string): string {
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

export function AdminTicketsPage() {
  const { locale, t } = useI18n();
  const localizePath = useLocalizedPath();
  const searchParams = useSearchParams();
  const requestedTicketId = searchParams.get("ticket");

  const [tickets, setTickets] = useState<OrderTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(() => requestedTicketId);
  const [fallbackTicket, setFallbackTicket] = useState<OrderTicket | null>(null);
  const [status, setStatus] = useState("OPEN");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true,
  );

  const fetchSeqRef = useRef(0);
  const prevExternalTicketIdRef = useRef<string | null>(requestedTicketId);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const syncViewport = () => setIsDesktop(mq.matches);
    const timeoutId = window.setTimeout(syncViewport, 0);
    mq.addEventListener("change", syncViewport);
    return () => {
      window.clearTimeout(timeoutId);
      mq.removeEventListener("change", syncViewport);
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const nextTicket = new URLSearchParams(window.location.search).get("ticket");
      prevExternalTicketIdRef.current = nextTicket;
      setSelectedId(nextTicket);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (requestedTicketId === prevExternalTicketIdRef.current) return;
    prevExternalTicketIdRef.current = requestedTicketId;
    const timeoutId = window.setTimeout(() => {
      setSelectedId(requestedTicketId);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [requestedTicketId]);

  const loadTickets = useCallback(
    async (silent = false) => {
      const seq = ++fetchSeqRef.current;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        const query = params.toString();
        const response = await fetchWithAuth(
          `${BACKEND_URL}/tickets/admin${query ? `?${query}` : ""}`,
          {
            headers: { "X-Ticket-Actor": "ADMIN" },
          },
        );
        if (!response.ok) throw new Error(t("tickets.error.load"));
        const data: OrderTicket[] = await response.json();
        if (seq !== fetchSeqRef.current) return;
        setTickets(data);
      } catch (err: unknown) {
        if (seq !== fetchSeqRef.current) return;
        if (!silent) {
          setError(err instanceof Error ? err.message : t("tickets.error.load"));
        }
      } finally {
        if (!silent && seq === fetchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [search, t],
  );

  const refreshTicketsSilently = useCallback(() => {
    void loadTickets(true);
  }, [loadTickets]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadTickets(false), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadTickets]);

  const loadTicketsRef = useRef(loadTickets);
  useEffect(() => {
    loadTicketsRef.current = loadTickets;
  }, [loadTickets]);

  useEffect(() => {
    let socketRef: Awaited<ReturnType<typeof getTicketSocket>> | null = null;
    let cancelled = false;

    const handleUpdate = () => {
      void loadTicketsRef.current(true);
    };

    const handleReadState = (payload?: { ticketId?: string; actor?: string }) => {
      if (!payload?.ticketId || payload.actor !== "ADMIN") return;
      setTickets((prev) =>
        prev.some((item) => item.id === payload.ticketId && item.unreadCount > 0)
          ? prev.map((item) =>
              item.id === payload.ticketId ? { ...item, unreadCount: 0 } : item,
            )
          : prev,
      );
    };

    const connect = async () => {
      try {
        const socket = await getTicketSocket("ADMIN");
        if (cancelled) return;
        socketRef = socket;
        socket.on("ticket:updated", handleUpdate);
        socket.on("ticket:read_state", handleReadState);
      } catch (err) {
        console.warn("[AdminTicketsPage] Realtime socket unavailable:", err);
      }
    };
    void connect();

    return () => {
      cancelled = true;
      if (socketRef) {
        socketRef.off("ticket:updated", handleUpdate);
        socketRef.off("ticket:read_state", handleReadState);
      }
    };
  }, []);

  const selectedFromList = useMemo(
    () => (selectedId ? tickets.find((item) => item.id === selectedId) ?? null : null),
    [selectedId, tickets],
  );

  useEffect(() => {
    if (!selectedId || loading || selectedFromList || fallbackTicket?.id === selectedId) {
      return;
    }

    let cancelled = false;
    fetchWithAuth(`${BACKEND_URL}/tickets/${selectedId}`, {
      headers: { "X-Ticket-Actor": "ADMIN" },
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as OrderTicket;
      })
      .then((data) => {
        if (!cancelled && data) {
          setFallbackTicket(data);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch requested ticket:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [fallbackTicket?.id, loading, selectedFromList, selectedId]);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return selectedFromList ?? (fallbackTicket?.id === selectedId ? fallbackTicket : null);
  }, [fallbackTicket, selectedFromList, selectedId]);

  const totalUnreadCount = useMemo(
    () => tickets.reduce((acc, item) => acc + (item.unreadCount || 0), 0),
    [tickets],
  );

  const statusCounts = useMemo(() => {
    let open = 0;
    let closed = 0;
    for (const item of tickets) {
      if (item.status === "OPEN") open += 1;
      else if (item.status === "CLOSED") closed += 1;
    }
    return {
      OPEN: open,
      CLOSED: closed,
      ALL: tickets.length,
    } as Record<string, number>;
  }, [tickets]);

  const visibleTickets = useMemo(
    () => (status === "ALL" ? tickets : tickets.filter((item) => item.status === status)),
    [status, tickets],
  );

  const handleSelectTicket = useCallback(
    (ticket: OrderTicket) => {
      const cleanTicket = ticket.unreadCount > 0 ? { ...ticket, unreadCount: 0 } : ticket;
      setSelectedId(ticket.id);
      setFallbackTicket(cleanTicket);
      if (ticket.unreadCount > 0) {
        setTickets((prev) =>
          prev.map((item) => (item.id === ticket.id ? { ...item, unreadCount: 0 } : item)),
        );
      }
      syncTicketQueryParamShallow(localizePath("/admin/panel/tickets"), ticket.id);
    },
    [localizePath],
  );

  const closeTicket = useCallback(() => {
    setSelectedId(null);
    setFallbackTicket(null);
    syncTicketQueryParamShallow(localizePath("/admin/panel/tickets"), null);
  }, [localizePath]);

  const changeStatus = async (nextStatus: TicketStatus) => {
    if (!selected) return;
    setUpdating(true);
    try {
      const response = await fetchWithAuth(`${BACKEND_URL}/tickets/admin/${selected.id}/status`, {
        method: "PATCH",
        headers: { "X-Ticket-Actor": "ADMIN" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error(t("tickets.error.status"));
      const updatedTicket = { ...selected, status: nextStatus };
      setFallbackTicket(updatedTicket);
      setTickets((prev) =>
        prev.map((item) => (item.id === selected.id ? { ...item, status: nextStatus } : item)),
      );
      await loadTickets(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("tickets.error.status"));
    } finally {
      setUpdating(false);
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeTicket();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, closeTicket]);

  const statusTabs = useMemo(
    () => [
      { value: "OPEN", label: t("tickets.status.open") },
      { value: "CLOSED", label: t("tickets.status.closed") },
      { value: "ALL", label: t("tickets.status.all") },
    ],
    [t],
  );

  const buildOrderHref = (orderId: string, orderType: "BUY" | "SELL") =>
    localizePath(
      orderType === "SELL"
        ? `/admin/panel/orders/listing?id=${orderId}`
        : `/admin/panel/orders/purchase?id=${orderId}`,
    );

  return (
    <div className="space-y-4">
      <AdminHeader
        title={t("tickets.adminTitle")}
        description={t("tickets.adminDescription")}
        icon={MessageSquare}
        actions={
          <div className="flex items-center gap-2.5">
            {totalUnreadCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/35 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-fuchsia-200 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-accent" />
                {totalUnreadCount} {t("tickets.unreadFilter")}
              </span>
            )}
            <AdminButton
              type="button"
              onClick={() => void loadTickets(false)}
              disabled={loading}
              loading={loading}
              icon={RefreshCw}
              variant="secondary"
            >
              {t("common.refresh")}
            </AdminButton>
          </div>
        }
      />

      {error && <AdminAlert>{error}</AdminAlert>}

      {/* Unified Helpdesk Split Workspace */}
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-white/[0.08] bg-[#110e1f] shadow-[0_18px_48px_rgba(0,0,0,0.4)] lg:h-[clamp(540px,calc(100dvh-185px),820px)] lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[370px_minmax(0,1fr)] xl:grid-cols-[395px_minmax(0,1fr)]">
        {/* Left Inbox Rail */}
        <div className="flex h-[480px] min-h-0 min-w-0 flex-col overflow-hidden border-b border-white/[0.07] bg-[#141124] lg:h-full lg:border-r lg:border-b-0">
          {/* Inbox Toolbar: Search + Status Filter */}
          <div className="shrink-0 space-y-2.5 border-b border-white/[0.07] bg-[#161229] p-3">
            <AdminSearchInput
              value={search}
              onChange={setSearch}
              placeholder={t("tickets.searchPlaceholder")}
              className="w-full"
            />

            <div className="flex w-full items-center gap-1 rounded-lg border border-white/[0.07] bg-[#0e0b1b] p-1">
              {statusTabs.map((tab) => {
                const active = status === tab.value;
                const count = statusCounts[tab.value] ?? 0;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setStatus(tab.value)}
                    className={`inline-flex h-8 flex-auto items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? "bg-accent text-white shadow-sm"
                        : "text-[#a59ec0] hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none tabular-nums ${
                        active
                          ? "bg-black/25 text-white"
                          : "bg-white/[0.07] text-[#c2bdd6]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ticket Thread List */}
          {loading ? (
            <div
              className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-hidden"
              aria-busy="true"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div key={idx} className="flex items-start gap-3 p-3.5 animate-pulse">
                  <div className="relative mt-0.5 shrink-0">
                    <div className="h-9 w-9 rounded-full bg-white/[0.08]" />
                    <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-white/[0.14] ring-2 ring-[#141124]" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-3 w-24 rounded bg-white/[0.09]" />
                      <div className="h-2.5 w-10 rounded bg-white/[0.06]" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-3.5 w-4/5 rounded bg-white/[0.12]" />
                      {idx < 2 && <div className="h-4 w-5 rounded-full bg-accent/25" />}
                    </div>
                    <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <div className="h-4 w-9 rounded bg-white/[0.07]" />
                        <div className="h-3 w-16 rounded bg-white/[0.06]" />
                        <div className="h-3 w-12 rounded bg-white/[0.06]" />
                      </div>
                      <div className="h-5 w-14 rounded-md bg-white/[0.07]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : visibleTickets.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <MessageSquare className="h-6 w-6 text-[#8880a4]" />
              <p className="text-xs text-[#a59ec0]">{t("tickets.noTickets")}</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-y-auto custom-scrollbar">
              {visibleTickets.map((ticket) => {
                const isSelected = selectedId === ticket.id;
                const userName = ticket.user?.name || t("admin.common.unknownUser");
                const userInitial = userName.trim()[0]?.toUpperCase() || "U";
                const lastMsg = ticket.lastMessage;
                const hasLastAttachments =
                  Array.isArray(lastMsg?.attachments) && lastMsg.attachments.length > 0;
                const lastBody = lastMsg?.body?.trim() || "";
                const activityTime = lastMsg?.createdAt || ticket.updatedAt || ticket.createdAt;

                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => handleSelectTicket(ticket)}
                    className={`flex w-full cursor-pointer items-start gap-3 p-3.5 text-left transition-colors ${
                      isSelected
                        ? "bg-accent/14 ring-1 ring-inset ring-accent/35"
                        : "hover:bg-white/[0.03]"
                    }`}
                  >
                    {/* Customer Avatar */}
                    <div className="relative mt-0.5 shrink-0">
                      {ticket.user?.avatar ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={ticket.user.avatar}
                          alt={userName}
                          className="h-9 w-9 rounded-full border border-white/15 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1f1a38] text-xs font-semibold text-white">
                          {userInitial}
                        </div>
                      )}
                      <span
                        className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#141124] ${
                          ticket.status === "OPEN" ? "bg-emerald-400" : "bg-[#7a7396]"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#d2cbe8]">
                          {userName}
                        </span>
                        <time
                          dateTime={activityTime}
                          className="shrink-0 text-[11px] text-[#968eb2] tabular-nums"
                        >
                          {formatCompactTicketTime(activityTime, locale)}
                        </time>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-white">
                          {ticket.subject}
                        </p>
                        {ticket.unreadCount > 0 && (
                          <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            {ticket.unreadCount}
                          </span>
                        )}
                      </div>

                      {/* Last Message Snippet */}
                      {lastMsg && (
                        <p className="flex items-center gap-1 truncate text-xs text-[#a59ec0]">
                          {lastMsg.senderType === "ADMIN" && (
                            <span className="font-medium text-[#cec7e4]">
                              {t("tickets.youPrefix")}:
                            </span>
                          )}
                          {lastBody ? (
                            <span className="truncate">{lastBody}</span>
                          ) : hasLastAttachments ? (
                            <span className="inline-flex items-center gap-1 text-fuchsia-200">
                              <ImageIcon className="h-3 w-3 shrink-0" />
                              {t("tickets.imageAttachmentPreview")}
                            </span>
                          ) : null}
                        </p>
                      )}

                      {/* Order & Status Chips */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[11px]">
                        <div className="flex items-center gap-1.5 font-mono text-[#a39cb9] tabular-nums">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              ticket.order.type === "SELL"
                                ? "bg-amber-500/12 text-amber-200"
                                : "bg-sky-500/12 text-sky-200"
                            }`}
                          >
                            {ticket.order.type}
                          </span>
                          <span>#{ticket.orderId.slice(0, 8)}</span>
                          {typeof ticket.order.totalPrice === "number" && (
                            <span className="text-[#cbc4e2]">
                              · ${ticket.order.totalPrice.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <AdminBadge tone={ticket.status === "OPEN" ? "success" : "neutral"}>
                          {t(`tickets.status.${ticket.status.toLowerCase()}`)}
                        </AdminBadge>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Conversation Stage (Desktop) */}
        <div className="hidden min-w-0 flex-col overflow-hidden bg-[#0c0a16] lg:flex lg:h-full">
          {selected && isDesktop ? (
            <>
              {/* Conversation Top Bar */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151126] px-5 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {selected.user?.avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={selected.user.avatar}
                      alt={selected.user.name || "User"}
                      className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1f1a38] text-sm font-semibold text-white">
                      {(selected.user?.name || "U")[0]?.toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">
                        {selected.subject}
                      </h3>
                      <AdminBadge tone={selected.status === "OPEN" ? "success" : "neutral"}>
                        {t(`tickets.status.${selected.status.toLowerCase()}`)}
                      </AdminBadge>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#a79fc2]">
                      <span className="font-medium text-[#dcd6ee]">
                        {selected.user?.name || t("admin.common.unknownUser")}
                      </span>
                      {selected.user?.steamId && (
                        <span className="font-mono text-[11px] text-[#9b93b8] tabular-nums">
                          · {t("admin.tickets.steamIdLabel")} {selected.user.steamId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Order Context & Ticket Actions */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={buildOrderHref(selected.orderId, selected.order.type)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-[#1c1733] px-2.5 text-xs font-medium text-[#dfd9f2] hover:border-accent/40 hover:bg-[#241e40] hover:text-white transition-colors tabular-nums"
                  >
                    <span className="font-mono">
                      {selected.order.type} #{selected.orderId.slice(0, 8)}
                    </span>
                    {typeof selected.order.totalPrice === "number" && (
                      <span className="text-emerald-300 font-semibold">
                        ${selected.order.totalPrice.toFixed(2)}
                      </span>
                    )}
                    <ExternalLink className="h-3.5 w-3.5 text-[#a79fc2]" />
                  </Link>

                  <AdminButton
                    type="button"
                    size="sm"
                    variant={selected.status === "OPEN" ? "danger" : "success"}
                    disabled={updating}
                    loading={updating}
                    onClick={() => changeStatus(selected.status === "OPEN" ? "CLOSED" : "OPEN")}
                  >
                    {selected.status === "OPEN" ? t("tickets.close") : t("tickets.reopen")}
                  </AdminButton>

                  <button
                    type="button"
                    onClick={closeTicket}
                    aria-label={t("common.close")}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18142b] text-[#a79fc2] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <TicketChat
                  ticket={selected}
                  actor="ADMIN"
                  onTicketUpdated={refreshTicketsSilently}
                  fillHeight
                  hideHeader
                />
              </div>
            </>
          ) : loading && selectedId ? (
            <div className="flex h-full flex-col overflow-hidden animate-pulse" aria-busy="true">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151126] px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-white/[0.09]" />
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-44 rounded bg-white/[0.12]" />
                      <div className="h-5 w-14 rounded-md bg-white/[0.08]" />
                    </div>
                    <div className="h-3 w-52 rounded bg-white/[0.07]" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-8 w-36 rounded-md bg-white/[0.07]" />
                  <div className="h-8 w-24 rounded-md bg-white/[0.07]" />
                  <div className="h-8 w-8 rounded-md bg-white/[0.07]" />
                </div>
              </div>
              <div className="flex-1 space-y-5 p-6">
                <div className="mx-auto h-5 w-20 rounded-full bg-white/[0.06]" />
                <div className="flex items-end gap-2.5">
                  <div className="h-7 w-7 rounded-full bg-white/[0.08]" />
                  <div className="space-y-1.5">
                    <div className="h-3 w-28 rounded bg-white/[0.07]" />
                    <div className="h-16 w-72 rounded-2xl rounded-bl-sm bg-white/[0.06]" />
                  </div>
                </div>
                <div className="flex flex-col items-end space-y-1.5">
                  <div className="h-3 w-20 rounded bg-white/[0.07]" />
                  <div className="h-20 w-80 rounded-2xl rounded-br-sm bg-accent/15" />
                </div>
              </div>
              <div className="border-t border-white/[0.08] bg-[#110e20] p-3.5">
                <div className="h-24 rounded-xl border border-white/[0.08] bg-[#17132a]" />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <AdminEmptyState
                icon={MessageSquare}
                title={t("admin.tickets.selectHint")}
              />
            </div>
          )}
        </div>
      </div>

      {/* Mobile Fullscreen Conversation Sheet */}
      {!isDesktop &&
        selected &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex h-dvh flex-col bg-[#0b0914] lg:hidden">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141024] px-3.5 py-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeTicket}
                  aria-label={t("common.close")}
                  className="rounded-md border border-white/10 bg-[#1c1833] p-2 text-white cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold text-white">
                    {selected.subject}
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-[#a59ec0]">
                    <span className="truncate">
                      {selected.user?.name || t("admin.common.unknownUser")}
                    </span>
                    <Link
                      href={buildOrderHref(selected.orderId, selected.order.type)}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-fuchsia-200 underline"
                    >
                      #{selected.orderId.slice(0, 8)}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
              <AdminButton
                type="button"
                size="sm"
                variant={selected.status === "OPEN" ? "danger" : "success"}
                disabled={updating}
                onClick={() => changeStatus(selected.status === "OPEN" ? "CLOSED" : "OPEN")}
              >
                {selected.status === "OPEN" ? t("tickets.close") : t("tickets.reopen")}
              </AdminButton>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <TicketChat
                ticket={selected}
                actor="ADMIN"
                onTicketUpdated={refreshTicketsSilently}
                fullscreen
                hideHeader
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
