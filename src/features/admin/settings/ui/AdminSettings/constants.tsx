import {
  Clock,
  Coins,
  CreditCard,
  Handshake,
  KeyRound,
  Landmark,
  LayoutDashboard,
  RefreshCw,
  TrendingUp,
  Webhook,
  type LucideIcon,
} from "lucide-react";

import type { Tab } from "@/features/admin/types";

export const SECRET_LABELS = [
  { key: "STEAM_API_KEY", label: "STEAM_API_KEY" },
  { key: "STEAMWEBAPI_API_KEY", label: "STEAMWEBAPI_API_KEY" },
  { key: "MERCADOPAGO_ACCESS_TOKEN", label: "MERCADOPAGO_ACCESS_TOKEN" },
  { key: "MERCADOPAGO_WEBHOOK_SECRET", label: "MERCADOPAGO_WEBHOOK_SECRET" },
  { key: "NOWPAYMENTS_API_KEY", label: "NOWPAYMENTS_API_KEY" },
  { key: "NOWPAYMENTS_IPN_SECRET", label: "NOWPAYMENTS_IPN_SECRET" },
  { key: "PAYPAL_CLIENT_ID", label: "PAYPAL_CLIENT_ID" },
  { key: "PAYPAL_CLIENT_SECRET", label: "PAYPAL_CLIENT_SECRET" },
  { key: "PAYPAL_SANDBOX", label: "PAYPAL_SANDBOX" },
  { key: "SENDGRID_API_KEY", label: "SENDGRID_API_KEY" },
  { key: "SENDGRID_FROM", label: "SENDGRID_FROM" },
  { key: "SENDGRID_TO", label: "SENDGRID_TO" },
];

export type SettingsGroupId =
  | "pricing"
  | "rules"
  | "payments"
  | "integrations"
  | "storefront";

export type SettingsSectionSlug =
  | "pricing"
  | "resell"
  | "rules"
  | "payments"
  | "transfer"
  | "webhook"
  | "credentials"
  | "sync"
  | "home-stats"
  | "sponsors";

export interface SettingsSectionMeta {
  id: Tab;
  slug: SettingsSectionSlug;
  href: string;
  group: SettingsGroupId;
  groupLabelKey: string;
  labelKey: string;
  descKey: string;
  icon: LucideIcon;
}

export const SETTINGS_SECTIONS: SettingsSectionMeta[] = [
  {
    id: "precios",
    slug: "pricing",
    href: "/admin/panel/settings/pricing",
    group: "pricing",
    groupLabelKey: "admin.settings.group.pricing",
    labelKey: "admin.settings.pricing",
    descKey: "admin.settings.pricingDesc",
    icon: TrendingUp,
  },
  {
    id: "reventa",
    slug: "resell",
    href: "/admin/panel/settings/resell",
    group: "pricing",
    groupLabelKey: "admin.settings.group.pricing",
    labelKey: "admin.settings.resell",
    descKey: "admin.settings.resellDesc",
    icon: Coins,
  },
  {
    id: "reglas",
    slug: "rules",
    href: "/admin/panel/settings/rules",
    group: "rules",
    groupLabelKey: "admin.settings.group.rules",
    labelKey: "admin.settings.rules",
    descKey: "admin.settings.rulesDesc",
    icon: Clock,
  },
  {
    id: "pagos",
    slug: "payments",
    href: "/admin/panel/settings/payments",
    group: "payments",
    groupLabelKey: "admin.settings.group.payments",
    labelKey: "admin.settings.payments",
    descKey: "admin.settings.paymentsDesc",
    icon: CreditCard,
  },
  {
    id: "transferencia",
    slug: "transfer",
    href: "/admin/panel/settings/transfer",
    group: "payments",
    groupLabelKey: "admin.settings.group.payments",
    labelKey: "admin.settings.transfer",
    descKey: "admin.settings.transferDesc",
    icon: Landmark,
  },
  {
    id: "webhook",
    slug: "webhook",
    href: "/admin/panel/settings/webhook",
    group: "integrations",
    groupLabelKey: "admin.settings.group.integrations",
    labelKey: "admin.settings.webhook",
    descKey: "admin.settings.webhookDesc",
    icon: Webhook,
  },
  {
    id: "credenciales",
    slug: "credentials",
    href: "/admin/panel/settings/credentials",
    group: "integrations",
    groupLabelKey: "admin.settings.group.integrations",
    labelKey: "admin.settings.credentials",
    descKey: "admin.settings.credentialsDesc",
    icon: KeyRound,
  },
  {
    id: "sync",
    slug: "sync",
    href: "/admin/panel/settings/sync",
    group: "integrations",
    groupLabelKey: "admin.settings.group.integrations",
    labelKey: "admin.settings.sync",
    descKey: "admin.settings.syncDesc",
    icon: RefreshCw,
  },
  {
    id: "homeStats",
    slug: "home-stats",
    href: "/admin/panel/settings/home-stats",
    group: "storefront",
    groupLabelKey: "admin.settings.group.storefront",
    labelKey: "admin.settings.homeStats",
    descKey: "admin.settings.homeStatsDesc",
    icon: LayoutDashboard,
  },
  {
    id: "sponsors",
    slug: "sponsors",
    href: "/admin/panel/settings/sponsors",
    group: "storefront",
    groupLabelKey: "admin.settings.group.storefront",
    labelKey: "admin.settings.sponsors",
    descKey: "admin.settings.sponsorsDesc",
    icon: Handshake,
  },
];

export const SETTINGS_GROUP_ORDER: SettingsGroupId[] = [
  "pricing",
  "rules",
  "payments",
  "integrations",
  "storefront",
];

export const TABS: {
  id: Tab;
  icon: React.ComponentType<{ className?: string }>;
}[] = SETTINGS_SECTIONS.map(({ id, icon }) => ({ id, icon }));
