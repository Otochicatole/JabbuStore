"use client";

import { usePathname, useRouter } from "next/navigation";

import { useI18n } from "./I18nProvider";
import { LOCALES, withLocalePath } from "./routing";
import type { Locale } from "./types";

export function LanguageSwitcher({
  compact = false,
  shape = "pill",
}: {
  compact?: boolean;
  shape?: "pill" | "rounded";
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
