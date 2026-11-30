"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Package,
  Search,
  Send,
  X,
} from "lucide-react";

import type { TranslationParams } from "@/shared/i18n/types";
import type { Order } from "@/features/tickets/types";

type Translate = (key: string, params?: TranslationParams) => string;

interface CreateTicketFormProps {
  creating: boolean;
  formError: string | null;
  message: string;
  orderOptions?: { value: string; label: string }[];
  orders: Order[];
  ordersLoading: boolean;
  selectedOrderId: string;
  subject: string;
  mobileSheet?: boolean;
  onClose: () => void;
  onMessageChange: (value: string) => void;
  onOrderChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onSubjectChange: (value: string) => void;
  t: Translate;
}

function getOrderSummaryLabel(order: Order): string {
  const firstItem = order.items?.[0]?.name;
  const extraCount = (order.items?.length ?? 0) - 1;
  if (!firstItem) {
    return `${order.type === "SELL" ? "Venta" : "Compra"} #${order.id.slice(0, 8)}`;
  }
  return extraCount > 0 ? `${firstItem} (+${extraCount})` : firstItem;
}

export function CreateTicketForm({
  creating,
  formError,
  message,
  orders,
  ordersLoading,
  selectedOrderId,
  subject,
  mobileSheet = false,
  onClose,
  onMessageChange,
  onOrderChange,
  onSubmit,
  onSubjectChange,
  t,
}: CreateTicketFormProps) {
  const [orderSearch, setOrderSearch] = useState("");
  const [pickerExpanded, setPickerExpanded] = useState(false);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const isPickerOpen = pickerExpanded || !selectedOrder;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const idMatch = order.id.toLowerCase().includes(q);
      const typeLabel = order.type === "SELL" ? "venta sell" : "compra buy";
      const itemMatch = order.items?.some((item) => item.name.toLowerCase().includes(q));
      return idMatch || typeLabel.includes(q) || Boolean(itemMatch);
    });
  }, [orderSearch, orders]);

  const quickTopics = [
    t("tickets.quickTopic.payment"),
    t("tickets.quickTopic.trade"),
    t("tickets.quickTopic.other"),
  ];

  const canSubmit =
    !creating &&
    orders.length > 0 &&
    Boolean(selectedOrderId) &&
    subject.trim().length >= 3 &&
    message.trim().length > 0;

  return (
    <form
      onSubmit={onSubmit}
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#0c0a16]"
    >
      {/* Top Integrated Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151126] px-4 py-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          {mobileSheet && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1c1833] text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
            <MessageSquarePlus className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm sm:text-base font-semibold text-white">
              {t("tickets.openTicket")}
            </h2>
            <p className="truncate text-xs text-[#a59ec0]">
              {t("tickets.newTicketSubtitle")}
            </p>
          </div>
        </div>

        {!mobileSheet && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#18142b] text-[#a79fc2] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Form Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6 space-y-5 custom-scrollbar">
        {formError && (
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <p>{formError}</p>
          </div>
        )}

        {/* Order Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#d2cbe8]">
              {t("tickets.relatedOrder")}
            </label>
            {selectedOrder && orders.length > 1 && (
              <button
                type="button"
                onClick={() => setPickerExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-fuchsia-300 hover:text-fuchsia-200 transition-colors cursor-pointer"
              >
                <span>
                  {isPickerOpen ? t("common.close") : t("tickets.changeOrder")}
                </span>
                {isPickerOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          {ordersLoading ? (
            <div className="h-16 w-full animate-pulse rounded-lg border border-white/[0.06] bg-[#141124]" />
          ) : orders.length === 0 ? (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <p>{t("tickets.noOrdersForTicket")}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedOrder && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-accent/35 bg-[#17122a] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    {selectedOrder.items?.[0]?.iconUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={selectedOrder.items[0].iconUrl}
                        alt={selectedOrder.items[0].name}
                        className="h-10 w-12 shrink-0 rounded-md border border-white/10 bg-[#0d0a18] object-contain p-0.5"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#0d0a18] text-[#9b93b8]">
                        <Package className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {getOrderSummaryLabel(selectedOrder)}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#a59ec0] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            selectedOrder.type === "SELL"
                              ? "bg-amber-500/15 text-amber-200"
                              : "bg-sky-500/15 text-sky-200"
                          }`}
                        >
                          {selectedOrder.type === "SELL" ? "Venta" : "Compra"}
                        </span>
                        <span>#{selectedOrder.id.slice(0, 8)}</span>
                        <span>·</span>
                        <span>
                          {new Date(selectedOrder.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <span className="text-xs font-bold text-emerald-300">
                      ${selectedOrder.totalPrice.toFixed(2)} USD
                    </span>
                    <p className="text-[10px] text-[#9b93b8] uppercase">
                      {selectedOrder.status}
                    </p>
                  </div>
                </div>
              )}

              {isPickerOpen && (
                <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#131022]">
                  {orders.length > 4 && (
                    <div className="border-b border-white/[0.06] p-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8d85a8]" />
                        <input
                          type="search"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder={t("tickets.searchOrdersPlaceholder")}
                          className="h-8 w-full rounded-md border border-white/10 bg-[#0b0915] pr-3 pl-8 text-xs text-white placeholder:text-[#867ea3] outline-none focus:border-accent/50"
                        />
                      </div>
                    </div>
                  )}

                  <div className="max-h-48 divide-y divide-white/[0.05] overflow-y-auto custom-scrollbar">
                    {filteredOrders.length === 0 ? (
                      <p className="py-5 text-center text-xs text-[#9b93b8]">
                        {t("tickets.noOrdersForTicket")}
                      </p>
                    ) : (
                      filteredOrders.map((order) => {
                        const isPicked = order.id === selectedOrderId;
                        return (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => {
                              onOrderChange(order.id);
                              setPickerExpanded(false);
                              setOrderSearch("");
                            }}
                            className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                              isPicked ? "bg-accent/15" : "hover:bg-white/[0.04]"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-white">
                                {getOrderSummaryLabel(order)}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#9b93b8] tabular-nums">
                                <span
                                  className={
                                    order.type === "SELL"
                                      ? "text-amber-300"
                                      : "text-sky-300"
                                  }
                                >
                                  {order.type === "SELL" ? "Venta" : "Compra"}
                                </span>
                                <span>#{order.id.slice(0, 8)}</span>
                                <span>·</span>
                                <span>${order.totalPrice.toFixed(2)} USD</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-medium text-[#9b93b8]">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                              {isPicked && (
                                <Check className="h-4 w-4 text-accent" />
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Subject + Quick Topic Chips */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#d2cbe8]">
              {t("tickets.subject")}
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {quickTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onSubjectChange(topic)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    subject === topic
                      ? "border-accent/40 bg-accent/15 text-fuchsia-200"
                      : "border-white/10 bg-[#151126] text-[#a79fc2] hover:border-white/20 hover:text-white"
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value.slice(0, 120))}
            placeholder={t("tickets.subjectPlaceholder")}
            className="h-10 w-full rounded-lg border border-white/10 bg-[#141124] px-3.5 text-sm text-white placeholder:text-[#867ea3] outline-none focus:border-accent/55 transition-colors"
            required
          />
        </div>

        {/* Initial Message */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#d2cbe8]">
              {t("tickets.initialMessage")}
            </label>
            <span className="text-[11px] text-[#968eb2] tabular-nums">
              {message.length}/2000
            </span>
          </div>
          <textarea
            value={message}
            onChange={(e) => onMessageChange(e.target.value.slice(0, 2000))}
            placeholder={t("tickets.initialMessagePlaceholder")}
            rows={5}
            className="w-full resize-none rounded-lg border border-white/10 bg-[#141124] px-3.5 py-2.5 text-sm text-white placeholder:text-[#867ea3] outline-none focus:border-accent/55 transition-colors"
            required
          />
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#110e20] px-4 py-3 sm:px-6">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9b93b8]">
          <ImagePlus className="h-3.5 w-3.5 text-accent shrink-0" />
          <span>{t("tickets.afterCreateImagesHint")}</span>
        </span>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 text-xs font-semibold text-[#c5bedc] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            {t("common.close")}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{t("tickets.create")}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
