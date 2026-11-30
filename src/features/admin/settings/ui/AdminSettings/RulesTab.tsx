"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Clock } from "lucide-react";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { AdminSection } from "@/features/admin/ui/AdminShell";
import type { SettingsState } from "./index";
import { FieldLabel, SaveButton, SectionHeader, StyledInput, ToggleSwitch } from "./FormControls";

interface RulesTabProps {
  settings: SettingsState;
  setSettings: Dispatch<SetStateAction<SettingsState>>;
  saving: boolean;
  saved: boolean;
  onSubmit: (e: FormEvent) => void;
}

export function RulesTab({ settings, setSettings, saving, saved, onSubmit }: RulesTabProps) {
  const { t } = useI18n();

  return (
    <AdminSection>
      <SectionHeader
        title={t("admin.settings.rulesTitle")}
        desc={t("admin.settings.rulesDesc")}
      />

      <form onSubmit={onSubmit} className="space-y-5">
        <ToggleSwitch
          checked={settings.autoRejectEnabled}
          onChange={(checked) =>
            setSettings((prev) => ({ ...prev, autoRejectEnabled: checked }))
          }
          label={t("admin.settings.rulesEnabled")}
        />

        <div className="max-w-xs space-y-1.5">
          <FieldLabel>{t("admin.settings.rulesDaysLabel")}</FieldLabel>
          <StyledInput
            type="number"
            min={1}
            max={365}
            step={1}
            required
            disabled={!settings.autoRejectEnabled}
            value={settings.autoRejectDays}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              setSettings((prev) => ({
                ...prev,
                autoRejectDays: Number.isNaN(parsed) ? 1 : Math.max(1, Math.min(365, parsed)),
              }));
            }}
          />
          <p className="text-[11px] leading-relaxed text-[#8e88a6]">
            {t("admin.settings.rulesDaysHint")}
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.07] bg-[#0d0a18] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Clock className="h-4 w-4 text-accent shrink-0" />
            <span>{t("admin.settings.rulesScopeTitle")}</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-[#9e98b6]">
            <li>{t("admin.settings.rulesScopePurchases")}</li>
            <li>{t("admin.settings.rulesScopeSales")}</li>
            <li>{t("admin.settings.rulesScopeQuotes")}</li>
            <li>{t("admin.settings.rulesScopeChances")}</li>
          </ul>
          <p className="pt-1 text-[11px] text-[#7d7698]">
            {t("admin.settings.rulesProtectedNote")}
          </p>
        </div>

        <SaveButton
          saving={saving}
          saved={saved}
          label={t("admin.settings.saveRules")}
        />
      </form>
    </AdminSection>
  );
}
