"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { useLocalizedPath } from "@/shared/i18n/useLocalizedPath";
import { stripLocaleFromPathname } from "@/shared/i18n/routing";
import {
  AdminAlert,
  AdminHeader,
  AdminPage,
} from "@/features/admin/ui/AdminShell";
import {
  SETTINGS_GROUP_ORDER,
  SETTINGS_SECTIONS,
} from "./constants";
import { useAdminSettings } from "./SettingsContext";

export function SettingsShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const localizePath = useLocalizedPath();
  const { saveError, clearSaveError } = useAdminSettings();

  const normalizedPathname = stripLocaleFromPathname(pathname);

  const activeSection = useMemo(() => {
    return (
      SETTINGS_SECTIONS.find(
        (section) =>
          normalizedPathname === section.href ||
          normalizedPathname.startsWith(`${section.href}/`),
      ) || SETTINGS_SECTIONS[0]!
    );
  }, [normalizedPathname]);

  const groupedSections = useMemo(() => {
    return SETTINGS_GROUP_ORDER.map((groupId) => {
      const items = SETTINGS_SECTIONS.filter((item) => item.group === groupId);
      return {
        id: groupId,
        label: items[0] ? t(items[0].groupLabelKey) : groupId,
        items,
      };
    }).filter((group) => group.items.length > 0);
  }, [t]);

  return (
    <AdminPage>
      <AdminHeader
        title={t("admin.globalSettings")}
        description={t("admin.settings.description")}
        icon={Settings}
      />

      {saveError && <AdminAlert>{saveError}</AdminAlert>}

      {/* Mobile horizontal navigation strip */}
      <nav
        aria-label={t("admin.globalSettings")}
        className="flex gap-1.5 overflow-x-auto rounded-lg border border-white/[0.07] bg-[#141124] p-1.5 lg:hidden custom-scrollbar"
      >
        {SETTINGS_SECTIONS.map((section) => {
          const Icon = section.icon;
          const active = activeSection.slug === section.slug;
          return (
            <Link
              key={section.slug}
              href={localizePath(section.href)}
              onClick={clearSaveError}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-accent text-white font-semibold"
                  : "text-[#a39db9] hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t(section.labelKey)}
            </Link>
          );
        })}
      </nav>

      {/* Desktop split layout: categorized settings navigation aside + active subroute */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr] lg:items-start">
        <aside className="hidden rounded-lg border border-white/[0.07] bg-[#141124] p-3 lg:block lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto custom-scrollbar">
          <nav className="space-y-4" aria-label={t("admin.globalSettings")}>
            {groupedSections.map((group) => (
              <div key={group.id} className="space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-semibold text-[#746e8d]">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((section) => {
                    const Icon = section.icon;
                    const active = activeSection.slug === section.slug;
                    return (
                      <Link
                        key={section.slug}
                        href={localizePath(section.href)}
                        onClick={clearSaveError}
                        aria-current={active ? "page" : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors ${
                          active
                            ? "bg-accent text-white font-semibold"
                            : "text-[#a39db9] font-medium hover:bg-white/[0.05] hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t(section.labelKey)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="rounded-lg border border-white/[0.07] bg-[#141124] px-4 py-3 text-xs text-[#9e98b6]">
            {t(activeSection.descKey)}
          </div>
          {children}
        </div>
      </div>
    </AdminPage>
  );
}
