import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";

import type { OrderTicket } from "@/features/tickets/domain/types";
import { TicketChat } from "@/features/tickets/ui/TicketChat";
import type { TranslationParams } from "@/shared/i18n/types";
import { useLocalizedPath } from "@/shared/i18n/useLocalizedPath";

type Translate = (key: string, params?: TranslationParams) => string;

interface TicketChatPortalProps {
  selected: OrderTicket;
  onClose: () => void;
  onTicketUpdated: () => void;
  t: Translate;
}

export function TicketChatPortal({
  selected,
  onClose,
  onTicketUpdated,
  t,
}: TicketChatPortalProps) {
  const localizePath = useLocalizedPath();
  const orderHref = localizePath(selected.order?.type === "SELL" ? "/listings" : "/purchases");
  const isOpen = selected.status === "OPEN";

  return createPortal(
    <div className="fixed inset-0 z-[120] flex h-dvh flex-col bg-[#0b0914] lg:hidden">
      <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#141024] px-3.5 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1c1833] text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-white">
                {selected.subject}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#a59ec0]">
              <Link
                href={orderHref}
                className="inline-flex items-center gap-1 font-mono text-fuchsia-200 underline tabular-nums"
              >
                {selected.order?.type === "SELL" ? "Venta" : "Compra"} #{selected.orderId.slice(0, 8)}
                <ExternalLink className="h-3 w-3" />
              </Link>
              {typeof selected.order?.totalPrice === "number" && (
                <span className="font-mono text-emerald-300 tabular-nums">
                  · ${selected.order.totalPrice.toFixed(2)} USD
                </span>
              )}
            </div>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
            isOpen
              ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
              : "border-white/10 bg-white/[0.04] text-[#b4adc9]"
          }`}
        >
          {isOpen ? t("tickets.status.open") : t("tickets.status.closed")}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <TicketChat
          ticket={selected}
          actor="USER"
          onTicketUpdated={onTicketUpdated}
          fullscreen
          hideHeader
        />
      </div>
    </div>,
    document.body,
  );
}
