import { AlertCircle, Loader2, MessageSquarePlus, X } from "lucide-react";

import { AdminSelect } from "@/shared/components/AdminSelect";
import type { TranslationParams } from "@/shared/i18n/types";
import type { Order } from "@/features/tickets/types";

type Translate = (key: string, params?: TranslationParams) => string;

interface CreateTicketFormProps {
  creating: boolean;
  formError: string | null;
  message: string;
  orderOptions: { value: string; label: string }[];
  orders: Order[];
  ordersLoading: boolean;
  selectedOrderId: string;
  subject: string;
  onClose: () => void;
  onMessageChange: (value: string) => void;
  onOrderChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onSubjectChange: (value: string) => void;
  t: Translate;
}

export function CreateTicketForm({
  creating,
  formError,
  message,
  orderOptions,
  orders,
  ordersLoading,
  selectedOrderId,
  subject,
  onClose,
  onMessageChange,
  onOrderChange,
  onSubmit,
  onSubjectChange,
  t,
}: CreateTicketFormProps) {
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0c0a16] p-4 sm:p-6 custom-scrollbar">
      <div className="mx-auto w-full max-w-xl rounded-xl border border-white/[0.08] bg-[#141124] p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
              <MessageSquarePlus className="h-4 w-4" />
            </div>
            <h3 className="text-base font-semibold text-white">
              {t("tickets.openTicket")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#1a1630] text-[#a79fc2] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p>{formError}</p>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#b5add0]">
              {t("tickets.relatedOrder")}
            </label>
            {ordersLoading ? (
              <div className="h-10 w-full animate-pulse rounded-lg bg-white/[0.06]" />
            ) : orders.length === 0 ? (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p>{t("tickets.noOrdersForTicket")}</p>
              </div>
            ) : (
              <AdminSelect
                value={selectedOrderId}
                onChange={onOrderChange}
                options={orderOptions}
                className="w-full"
                buttonClassName="w-full h-10 px-3.5 bg-[#0f0c1d] border border-white/10 hover:border-white/20 focus:border-accent/50 rounded-lg text-xs text-white outline-none transition-colors flex items-center justify-between gap-2 cursor-pointer font-medium"
                menuClassName="absolute left-0 top-full mt-1.5 w-full bg-[#151126] border border-white/12 rounded-lg overflow-hidden shadow-2xl z-40"
                optionClassName="w-full text-left px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#b5add0]">
              {t("tickets.subject")}
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => onSubjectChange(e.target.value.slice(0, 120))}
              placeholder={t("tickets.subjectPlaceholder")}
              className="w-full h-10 px-3.5 bg-[#0f0c1d] border border-white/10 hover:border-white/20 focus:border-accent/50 rounded-lg text-xs text-white placeholder:text-[#867ea3] outline-none transition-colors"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#b5add0]">
              {t("tickets.initialMessage")}
            </label>
            <textarea
              value={message}
              onChange={(e) => onMessageChange(e.target.value.slice(0, 2000))}
              placeholder={t("tickets.initialMessagePlaceholder")}
              rows={4}
              className="w-full resize-none px-3.5 py-2.5 bg-[#0f0c1d] border border-white/10 hover:border-white/20 focus:border-accent/50 rounded-lg text-xs text-white placeholder:text-[#867ea3] outline-none transition-colors"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-4 text-xs font-semibold text-[#c5bedc] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
            >
              {t("common.close")}
            </button>
            <button
              type="submit"
              disabled={
                creating ||
                orders.length === 0 ||
                !selectedOrderId ||
                subject.trim().length < 3 ||
                !message.trim()
              }
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{t("tickets.create")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
