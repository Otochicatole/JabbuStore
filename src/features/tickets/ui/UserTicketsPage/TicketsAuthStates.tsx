import { AlertCircle } from "lucide-react";

import { useI18n } from "@/shared/i18n/I18nProvider";

export function TicketsAuthLoading() {
  return (
    <div className="pt-16">
      <div
        className="mx-auto flex h-[calc(98dvh-4rem)] max-w-7xl flex-col overflow-hidden px-3 pt-2.5 pb-2 text-white font-sans animate-pulse sm:px-6 sm:pt-4 sm:pb-3"
        aria-busy="true"
      >
        {/* Header Skeleton */}
        <div className="mb-3 sm:mb-4 flex shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-white/[0.07] pb-3 sm:pb-3.5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-white/[0.08]" />
            <div className="space-y-2">
              <div className="h-6 w-48 rounded bg-white/[0.12]" />
              <div className="h-3.5 w-72 max-w-[70vw] rounded bg-white/[0.06]" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-28 rounded-lg bg-white/[0.07]" />
            <div className="h-10 w-32 rounded-lg bg-accent/25" />
          </div>
        </div>

        {/* Split Workspace Skeleton */}
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-xl border border-white/[0.08] bg-[#110e1f] lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
          <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#141124] lg:border-r lg:border-white/[0.07]">
            <div className="shrink-0 space-y-2.5 border-b border-white/[0.07] bg-[#161229] p-3">
              <div className="h-9 w-full rounded-lg bg-white/[0.06]" />
              <div className="h-10 w-full rounded-lg bg-[#0e0b1b]" />
            </div>
            <div className="min-h-0 flex-1 divide-y divide-white/[0.05] overflow-hidden">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="h-3.5 w-3/4 rounded bg-white/[0.11]" />
                    <div className="h-3 w-10 rounded bg-white/[0.06]" />
                  </div>
                  <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
                  <div className="flex items-center justify-between pt-0.5">
                    <div className="h-4 w-28 rounded bg-white/[0.07]" />
                    <div className="h-5 w-14 rounded-md bg-white/[0.07]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden lg:flex h-full min-h-0 flex-col justify-between bg-[#0c0a16] p-6">
            <div className="h-12 w-full rounded-lg bg-white/[0.04]" />
            <div className="mx-auto h-24 w-64 rounded-xl bg-white/[0.03]" />
            <div className="h-20 w-full rounded-xl bg-white/[0.04]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function TicketsLoginRequired() {
  const { t } = useI18n();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-28 pb-20 text-white min-h-screen font-sans flex flex-col justify-center items-center">
      <div className="text-center py-16 px-6 sm:px-8 bg-[#141124] border border-white/[0.08] rounded-2xl max-w-md w-full shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">
          {t("tickets.loginRequiredTitle")}
        </h2>
        <p className="text-sm text-[#a59ec0]">
          {t("tickets.loginRequired")}
        </p>
      </div>
    </div>
  );
}
