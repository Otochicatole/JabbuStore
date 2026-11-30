"use client";

import { usePathname, useRouter } from "next/navigation";

import { AdminSelect } from "@/shared/components/AdminSelect";
import { useI18n } from "./I18nProvider";
import { LOCALES, withLocalePath } from "./routing";
import type { Locale } from "./types";

export function LanguageSwitcher({
  compact = false,
  shape = "pill",
  variant = "segmented",
}: {
  compact?: boolean;
  shape?: "pill" | "rounded";
  variant?: "segmented" | "select";
}) {
  const { locale, setLocale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const containerRadius = shape === "rounded" ? "rounded-md" : "rounded-full";
  const itemRadius = shape === "rounded" ? "rounded-[4px]" : "rounded-full";

  const handleLocaleChange = (nextLocale: Locale) => {
    setLocale(nextLocale);
    const localizedPath = withLocalePath(pathname || "/", nextLocale);
    const query = window.location.search.replace(/^\?/, "");
    const hash = window.location.hash;
    const destination = query ? `${localizedPath}?${query}${hash}` : `${localizedPath}${hash}`;
    router.replace(destination, { scroll: false });
  };

  if (variant === "select") {
    return (
      <AdminSelect
        ariaLabel={t("language.label")}
        value={locale}
        options={LOCALES.map((item) => ({
          value: item,
          label: t(`language.${item}`),
        }))}
        onChange={(value) => handleLocaleChange(value as Locale)}
        className="w-[58px] shrink-0"
        buttonClassName="flex h-7 w-full cursor-pointer items-center justify-between gap-1 rounded-md border border-white/[0.08] bg-transparent px-2 text-[10px] font-black uppercase tracking-wider text-white/90 outline-none transition-colors hover:border-accent/50 hover:bg-white/[0.03] focus:border-accent"
        menuClassName="absolute left-0 top-full z-50 mt-1.5 min-w-[72px] overflow-hidden rounded-md border border-white/10 bg-[#120f22] shadow-2xl"
        optionClassName="flex w-full items-center justify-between gap-2 whitespace-nowrap px-2.5 py-1.5 text-left text-[10px] font-black uppercase tracking-wider transition-colors"
      />
    );
  }

  return (
    <div
      className={`flex items-center gap-0.5 w-fit min-w-[100px] ${containerRadius} border border-white/10 bg-white/[0.02] p-0.5 ${
        compact ? "" : "min-w-fit"
      }`}
      aria-label={t("language.label")}
    >
      {LOCALES.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => handleLocaleChange(item)}
          className={`flex items-center justify-center ${itemRadius} px-2.5 h-6 text-[9px] w-full font-black uppercase tracking-wider transition-all cursor-pointer leading-none ${
            locale === item
              ? "bg-accent text-white shadow-[0_0_14px_rgba(217,70,239,0.25)]"
              : "text-white/40 hover:text-white"
          }`}
        >
          {t(`language.${item}`)}
        </button>
      ))}
    </div>
  );
}
