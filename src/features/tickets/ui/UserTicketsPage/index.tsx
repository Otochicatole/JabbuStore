"use client";

import { Suspense } from "react";
import Link from "next/link";
import {
  ExternalLink,
  MessageSquare,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";

import { TicketChat } from "@/features/tickets/ui/TicketChat";
import { useLocalizedPath } from "@/shared/i18n/useLocalizedPath";
import { CreateTicketForm } from "./CreateTicketForm";
import { TicketChatPortal } from "./TicketChatPortal";
import { TicketPageHeader } from "./TicketPageHeader";
import { TicketsAuthLoading, TicketsLoginRequired } from "./TicketsAuthStates";
import { TicketsError, TicketsListPanel } from "./TicketsListPanel";
import { useUserTickets } from "./useUserTickets";

export function UserTicketsPage() {
  return (
    <Suspense fallback={<TicketsAuthLoading />}>
      <UserTicketsPageContent />
    </Suspense>
  );
}

function UserTicketsPageContent() {
  const tickets = useUserTickets();
  const localizePath = useLocalizedPath();

  if (tickets.authLoading) {
    return <TicketsAuthLoading />;
  }

  if (!tickets.profile) {
    return <TicketsLoginRequired />;
  }

  const selected = tickets.selected;
  const orderHref = selected
    ? localizePath(selected.order?.type === "SELL" ? "/listings" : "/purchases")
    : "/purchases";

  return (
    <div className="pt-16">
      <div className="mx-auto flex h-[calc(98dvh-4rem)] max-w-7xl flex-col overflow-hidden px-3 pt-2.5 pb-2 text-white font-sans sm:px-6 sm:pt-4 sm:pb-3">
        <TicketPageHeader
          loading={tickets.loading}
          totalUnreadCount={tickets.totalUnreadCount}
          onNewTicket={tickets.handleNewTicketClick}
          onRefresh={() => void tickets.loadTickets(false)}
          t={tickets.t}
        />

        {tickets.error && <TicketsError error={tickets.error} />}

        {/* Mobile Fullscreen CreateTicket Sheet (< lg) */}
        {!tickets.isDesktop &&
          tickets.showCreateForm &&
          typeof document !== "undefined" && (
            <div className="fixed inset-0 z-[120] h-dvh w-full bg-[#0c0a16] lg:hidden">
              <CreateTicketForm
                creating={tickets.creating}
                formError={tickets.formError}
                message={tickets.message}
                orders={tickets.orders}
                ordersLoading={tickets.ordersLoading}
                selectedOrderId={tickets.selectedOrderId}
                subject={tickets.subject}
                mobileSheet
                onClose={tickets.handleCloseCreateForm}
                onMessageChange={tickets.setMessage}
                onOrderChange={tickets.setSelectedOrderId}
                onSubmit={tickets.handleCreateTicket}
                onSubjectChange={tickets.setSubject}
                t={tickets.t}
              />
            </div>
          )}

        {/* Unified Split-Desk Helpdesk Workspace */}
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-xl border border-white/[0.08] bg-[#110e1f] shadow-[0_18px_48px_rgba(0,0,0,0.4)] lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
        {/* Left Inbox Rail */}
        <TicketsListPanel
          filteredTickets={tickets.filteredTickets}
          loading={tickets.loading}
          locale={tickets.locale}
          search={tickets.search}
          selectedTicketId={selected?.id}
          statusCounts={tickets.statusCounts}
          statusFilter={tickets.statusFilter}
          onSearchChange={tickets.setSearch}
          onSelectTicket={tickets.handleSelectTicket}
          onStatusFilterChange={tickets.setStatusFilter}
          t={tickets.t}
        />

        {/* Right Conversation / Form Stage (Desktop lg+) */}
        <div className="hidden min-h-0 min-w-0 flex-col overflow-hidden bg-[#0c0a16] lg:flex lg:h-full">
          {tickets.showCreateForm ? (
            <CreateTicketForm
              creating={tickets.creating}
              formError={tickets.formError}
              message={tickets.message}
              orderOptions={tickets.orderOptions}
              orders={tickets.orders}
              ordersLoading={tickets.ordersLoading}
              selectedOrderId={tickets.selectedOrderId}
              subject={tickets.subject}
              onClose={tickets.handleCloseCreateForm}
              onMessageChange={tickets.setMessage}
              onOrderChange={tickets.setSelectedOrderId}
              onSubmit={tickets.handleCreateTicket}
              onSubjectChange={tickets.setSubject}
              t={tickets.t}
            />
          ) : selected && tickets.isDesktop ? (
            <>
              {/* Desktop Conversation Header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151126] px-5 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/35 bg-accent/15 text-fuchsia-200">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-white">
                        {selected.subject}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          selected.status === "OPEN"
                            ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
                            : "border-white/10 bg-white/[0.04] text-[#b4adc9]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            selected.status === "OPEN" ? "bg-emerald-400" : "bg-[#8f89a8]"
                          }`}
                        />
                        {selected.status === "OPEN"
                          ? tickets.t("tickets.status.open")
                          : tickets.t("tickets.status.closed")}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#a79fc2]">
                      {tickets.t("tickets.supportLabel")} JabbuStore
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={orderHref}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-[#1c1733] px-2.5 text-xs font-medium text-[#dfd9f2] hover:border-accent/40 hover:bg-[#241e40] hover:text-white transition-colors tabular-nums"
                  >
                    <span className="font-mono">
                      {selected.order?.type === "SELL" ? "Venta" : "Compra"} #{selected.orderId.slice(0, 8)}
                    </span>
                    {typeof selected.order?.totalPrice === "number" && (
                      <span className="text-emerald-300 font-semibold">
                        ${selected.order.totalPrice.toFixed(2)}
                      </span>
                    )}
                    <ExternalLink className="h-3.5 w-3.5 text-[#a79fc2]" />
                  </Link>

                  <button
                    type="button"
                    onClick={tickets.handleCloseChat}
                    aria-label={tickets.t("common.close")}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18142b] text-[#a79fc2] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <TicketChat
                  ticket={selected}
                  actor="USER"
                  onTicketUpdated={() => void tickets.loadTickets(true)}
                  fillHeight
                  hideHeader
                />
              </div>
            </>
          ) : tickets.loading && tickets.selectedId ? (
            <div className="flex h-full flex-col overflow-hidden animate-pulse" aria-busy="true">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151126] px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-white/[0.09]" />
                  <div className="space-y-2">
                    <div className="h-4 w-44 rounded bg-white/[0.12]" />
                    <div className="h-3 w-32 rounded bg-white/[0.07]" />
                  </div>
                </div>
                <div className="h-8 w-36 rounded-md bg-white/[0.07]" />
              </div>
              <div className="flex-1 space-y-5 p-6">
                <div className="mx-auto h-5 w-20 rounded-full bg-white/[0.06]" />
                <div className="h-16 w-72 rounded-2xl bg-white/[0.06]" />
                <div className="ml-auto h-16 w-64 rounded-2xl bg-accent/15" />
              </div>
              <div className="border-t border-white/[0.08] bg-[#110e20] p-3.5">
                <div className="h-24 rounded-xl bg-[#17132a]" />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#18142b] text-[#a59ec0]">
                <MessageSquare className="h-6 w-6" />
              </div>
              <div className="max-w-sm space-y-1">
                <p className="text-sm font-semibold text-white">
                  {tickets.t("tickets.selectTicket")}
                </p>
                <p className="text-xs text-[#9b93b8] leading-relaxed">
                  {tickets.t("tickets.selectOrCreateHint")}
                </p>
              </div>
              <button
                type="button"
                onClick={tickets.handleNewTicketClick}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent/90 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{tickets.t("tickets.openTicket")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Fullscreen Sheet (< lg) */}
      {!tickets.isDesktop && selected && (
        <TicketChatPortal
          selected={selected}
          onClose={tickets.handleCloseChat}
          onTicketUpdated={() => void tickets.loadTickets(true)}
          t={tickets.t}
        />
      )}
      </div>
    </div>
  );
}
