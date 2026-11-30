"use client";

import { CircleAlert } from "lucide-react";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { DISPLAY_CURRENCIES, type DisplayCurrency } from "../domain/currency";
import { useCurrency } from "../context/CurrencyContext";

export function CurrencySelector({
  compact = false,
  fullWidth = false,
}: {
  compact?: boolean;
  fullWidth?: boolean;
}) {
  const { t } = useI18n();
  const { selectedCurrency, setCurrency, ready, saving, conversionUnavailable } = useCurrency();

  return (
    <div
      className={fullWidth ? "w-full space-y-2" : "flex items-center gap-2"}
      title={conversionUnavailable ? t("currency.unavailable") : t("currency.label")}
    >
      {!compact && (
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted">
          {t("currency.label")}
        </span>
      )}

      <div
        role="group"
        aria-label={t("currency.label")}
        className={fullWidth ? "grid grid-cols-2 gap-2 w-full" : "inline-grid grid-cols-2 gap-1.5"}
      >
        {DISPLAY_CURRENCIES.map((currency) => {
          const isActive = selectedCurrency === currency;
          return (
            <button
              key={currency}
              type="button"
              disabled={!ready || saving}
              aria-pressed={isActive}
              onClick={() => void setCurrency(currency as DisplayCurrency).catch(() => undefined)}
              className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                fullWidth ? "w-full px-3" : "min-w-[52px] px-2.5"
              } ${
                isActive
                  ? "border-accent bg-accent/10 text-white"
                  : "border-white/5 bg-white/[0.02] text-white/55 hover:border-accent/40 hover:text-white"
              }`}
            >
              {currency}
            </button>
          );
        })}
      </div>

      {conversionUnavailable && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300/90">
          <CircleAlert aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          {fullWidth && <span>{t("currency.unavailable")}</span>}
        </div>
      )}
    </div>
  );
}
