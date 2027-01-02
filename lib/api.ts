import type { Transaction, Category, CurrencyCode } from "@/lib/types";
import { apiBaseUrl } from "@/lib/api-origin";
import {
  cacheTransactions,
  getCachedTransactions,
  listMutations,
  queueMutation,
  removeMutation,
  removeQueuedCreate,
  updateQueuedCreate,
} from "@/lib/offlineTransactions";

export type { Transaction, Category };

const API_URL = apiBaseUrl();

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("mf:token");
}

/**
 * A 401 on a request that *did* carry a token means the token is stale
 * (expired, or signed with a secret the API no longer uses). Evict it and
 * bounce to /login so the app doesn't keep rendering the authenticated shell
 * against an invalid session. Guarded so we don't loop when already on /login.
 */
function handleStaleSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("mf:token");
  localStorage.removeItem("mf:auth");
  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

const ASKS_PASSWORD = /^\/users\/(password$|whatsapp\/numbers\/)/;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData
      ? {}
      : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    // API responses are user/session-specific. Avoid browser revalidation
    // returning an empty 304 response that the JSON parser cannot consume.
    cache: options.cache ?? "no-store",
  });

  if (!res.ok) {
    // Only a rejected *authenticated* request signals a stale session. A 401
    // from login/forgot-password (no token sent) is just bad credentials and
    // must surface to the caller as an ApiError instead.
    const body = await res.json().catch(() => ({}));
    const message = body?.message ?? `HTTP ${res.status}`;
    // Endpoints that ask for the password again also answer 401, with their
    // own message, when it is wrong. That must not sign the user out.
    const wrongPassword = ASKS_PASSWORD.test(path) && message !== "Unauthorized";
    if (res.status === 401 && token && !wrongPassword) handleStaleSession();
    throw new ApiError(
      res.status,
      Array.isArray(message) ? message.join(", ") : message,
    );
  }

  // Some endpoints answer 200 or 201 without a body instead of 204.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface WhatsappStatus {
  state: "connected" | "not_connected" | "restricted" | "channel_unavailable";
  linked: boolean;
  activeCount: number;
  limit: number;
  businessPhone?: string | null;
  numbers: WhatsappNumber[];
}

export interface WhatsappNumber {
  id: string;
  label: string;
  phone: string;
  state: "active" | "restricted" | "revoked";
  isPrimary: boolean;
  notificationsEnabled: boolean;
  linkedAt: string;
}

export interface WhatsappLinkInvite {
  linkUrl: string;
  expiresAt: string;
  label: string;
}

export interface WhatsappChallenge {
  challengeId: string;
  token: string;
  expiresAt: string;
  waMeUrl?: string;
  linkUrl?: string;
  usedAt?: string | null;
  status?: string;
}

export const whatsappV2Api = {
  status: () => request<WhatsappStatus>("/users/whatsapp"),
  /** Only call after the person has accepted the WhatsApp processing notice. */
  invite: (label?: string) =>
    request<WhatsappLinkInvite>("/users/whatsapp/numbers/challenge", {
      method: "POST",
      body: JSON.stringify({ label, acceptWhatsAppNotice: true }),
    }),
  updateNumber: (
    id: string,
    data: Partial<Pick<WhatsappNumber, "label" | "notificationsEnabled">>,
  ) =>
    request<unknown>(`/users/whatsapp/numbers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  setPrimary: (id: string) =>
    request<unknown>(`/users/whatsapp/numbers/${id}/primary`, { method: "POST" }),
  unlink: (id: string, password: string) =>
    request<void>(`/users/whatsapp/numbers/${id}`, {
      method: "DELETE",
      body: JSON.stringify({ password }),
    }),
  challenge: (label: string) =>
    request<WhatsappChallenge>("/users/whatsapp/link", {
      method: "POST",
      body: JSON.stringify({ label }),
    }),
  challengeStatus: (id: string) =>
    request<WhatsappChallenge>(`/users/whatsapp/challenges/${id}`),
  commands: () =>
    request<
      Array<{
        name: string;
        group: string;
        title: string;
        help: string;
        examples: string[];
        keywords?: string[];
        kind: string;
        confirmation: boolean;
        webPath?: string;
      }>
    >("/whatsapp/commands"),
};

export interface FeedbackEntry {
  id: string;
  type: "criticism" | "feature" | "bug" | "question" | "help";
  area: string;
  message: string;
  rating: number | null;
  status: "received" | "reviewing" | "planned" | "completed" | "declined";
  source: "web" | "whatsapp" | "help";
  createdAt: string;
  replies: Array<{
    id: string;
    author: string;
    message: string;
    createdAt: string;
  }>;
}

export const feedbackApi = {
  list: () => request<FeedbackEntry[]>("/feedback"),
  create: (data: {
    type: FeedbackEntry["type"];
    area: string;
    message: string;
    rating?: number;
    contactConsent?: boolean;
    source?: FeedbackEntry["source"];
    helpArticleSlug?: string;
    context?: Record<string, unknown>;
  }) =>
    request<FeedbackEntry>("/feedback", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  attach: (id: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<{ id: string; screenshotKey: string }>(
      `/feedback/${id}/attachments`,
      { method: "POST", body },
    );
  },
};

export interface OnboardingChecklist {
  completed: boolean;
  completedCount: number;
  steps: Array<{
    key: string;
    label: string;
    completed: boolean;
    href: string;
    helpSlug: string;
  }>;
}

export interface FinancialSummary {
  smartRules: { activeCount: number };
  plan: {
    goalId: string;
    name: string;
    progress: number;
    targetAmount: number;
    percentage: number;
  } | null;
  netWorth: {
    total: number;
    currency: string;
    date: string;
    ageDays: number;
  } | null;
  analytics: { expense30Days: number };
  health: { score: number | null; period: string } | null;
}

export const experienceApi = {
  checklist: () => request<OnboardingChecklist>("/onboarding/checklist"),
  financialSummary: () => request<FinancialSummary>("/financial/summary"),
  uiState: (key: string) =>
    request<{ key: string; value: Record<string, unknown> | null }>(
      `/users/ui-state/${key}`,
    ),
  setUiState: (key: string, value: Record<string, unknown>) =>
    request(`/users/ui-state/${key}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    }),
};

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  avatarVersion?: number;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export const authApi = {
  register: (data: { email: string; name: string; password: string }) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  me: () => request<AuthUser>("/auth/me"),

  forgotPassword: (email: string) =>
    request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),
};

// ── Profile ───────────────────────────────────────────────────────────────────

export const profileApi = {
  get: () => request<AuthUser>("/users/profile"),
  updateName: (name: string) =>
    request<AuthUser>("/users/profile", {
      method: "PUT",
      body: JSON.stringify({ name }),
    }),
  changePassword: (oldPassword: string, newPassword: string) =>
    request<void>("/users/password", {
      method: "PUT",
      body: JSON.stringify({ oldPassword, newPassword }),
    }),
  deleteAccount: () => request<void>("/users/account", { method: "DELETE" }),
  uploadAvatar: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<AuthUser>("/profile/avatar", { method: "POST", body });
  },
  deleteAvatar: () =>
    request<AuthUser>("/profile/avatar", { method: "DELETE" }),
};

export function apiAssetUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${API_URL.replace(/\/api\/?$/, "")}${path}`;
}

// ── Budgets ───────────────────────────────────────────────────────────────────

export interface ApiBudget {
  id: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    color: string;
    icon: string;
    type: string;
  };
  amount: number;
  month: string;
}

export const budgetsApi = {
  getAll: (month?: string) => {
    const qs = month ? `?month=${month}` : "";
    return request<ApiBudget[]>(`/budgets${qs}`);
  },
  upsert: (data: { categoryId: string; amount: number; month: string }) =>
    request<ApiBudget>("/budgets", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  delete: (id: string) => request<void>(`/budgets/${id}`, { method: "DELETE" }),
  copyPrevious: (month: string) =>
    request<ApiBudget[]>("/budgets/copy-previous", {
      method: "POST",
      body: JSON.stringify({ month }),
    }),
};

// ── Categories ────────────────────────────────────────────────────────────────

export type ApiCategory = Category;

export const categoriesApi = {
  getAll: () => request<ApiCategory[]>("/categories"),
  create: (data: Omit<ApiCategory, "id" | "isDefault">) =>
    request<ApiCategory>("/categories", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<Omit<ApiCategory, "id" | "isDefault">>) =>
    request<ApiCategory>(`/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/categories/${id}`, { method: "DELETE" }),
};

// ── Transactions ──────────────────────────────────────────────────────────────

export interface ApiTransaction extends Transaction {
  category?: ApiCategory;
}

export interface TransactionFiltersApi {
  type?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  accountId?: string;
}

type TransactionWrite = Omit<
  ApiTransaction,
  "id" | "createdAt" | "updatedAt" | "category"
>;

function isNetworkError(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (typeof navigator !== "undefined" && !navigator.onLine)
  );
}

export const transactionsApi = {
  getAll: async (filters?: TransactionFiltersApi) => {
    const params = new URLSearchParams();
    if (filters?.type) params.set("type", filters.type);
    if (filters?.categoryId) params.set("categoryId", filters.categoryId);
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.accountId) params.set("accountId", filters.accountId);
    const qs = params.toString();
    try {
      const rows = await request<ApiTransaction[]>(
        `/transactions${qs ? `?${qs}` : ""}`,
      );
      if (!filters) await cacheTransactions(rows);
      return rows;
    } catch (error) {
      if (!filters && isNetworkError(error)) {
        const cached = await getCachedTransactions();
        if (cached.length) return cached;
      }
      throw error;
    }
  },
  create: async (data: TransactionWrite) => {
    const clientMutationId = data.clientMutationId ?? crypto.randomUUID();
    const payload = { ...data, clientMutationId };
    try {
      return await request<ApiTransaction>("/transactions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (!isNetworkError(error)) throw error;
      const now = new Date().toISOString();
      const optimistic: ApiTransaction = {
        ...payload,
        id: `offline:${clientMutationId}`,
        createdAt: now,
        updatedAt: now,
      } as ApiTransaction;
      await queueMutation({
        id: crypto.randomUUID(),
        method: "POST",
        path: "/transactions",
        body: payload,
        clientMutationId,
        createdAt: Date.now(),
      });
      const cached = await getCachedTransactions();
      await cacheTransactions([optimistic, ...cached]);
      return optimistic;
    }
  },
  update: async (id: string, data: Partial<TransactionWrite>) => {
    if (id.startsWith("offline:")) {
      const clientMutationId = id.slice("offline:".length);
      await updateQueuedCreate(
        clientMutationId,
        data as Record<string, unknown>,
      );
      const cached = await getCachedTransactions();
      const updated = cached.find((row) => row.id === id);
      const next = cached.map((row) =>
        row.id === id
          ? { ...row, ...data, updatedAt: new Date().toISOString() }
          : row,
      );
      await cacheTransactions(next);
      return { ...updated, ...data } as ApiTransaction;
    }
    try {
      return await request<ApiTransaction>(`/transactions/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    } catch (error) {
      if (!isNetworkError(error)) throw error;
      await queueMutation({
        id: crypto.randomUUID(),
        method: "PUT",
        path: `/transactions/${id}`,
        body: data,
        createdAt: Date.now(),
      });
      const cached = await getCachedTransactions();
      const next = cached.map((row) =>
        row.id === id
          ? { ...row, ...data, updatedAt: new Date().toISOString() }
          : row,
      );
      await cacheTransactions(next);
      return next.find((row) => row.id === id)!;
    }
  },
  delete: async (id: string) => {
    if (id.startsWith("offline:")) {
      await removeQueuedCreate(id.slice("offline:".length));
    } else {
      try {
        await request<void>(`/transactions/${id}`, { method: "DELETE" });
      } catch (error) {
        if (!isNetworkError(error)) throw error;
        await queueMutation({
          id: crypto.randomUUID(),
          method: "DELETE",
          path: `/transactions/${id}`,
          createdAt: Date.now(),
        });
      }
    }
    await cacheTransactions(
      (await getCachedTransactions()).filter((row) => row.id !== id),
    );
  },
  bulkDelete: async (ids: string[]) => {
    for (const id of ids) await transactionsApi.delete(id);
  },
};

// ── Quick entry (PRD v2.1a "Catat Cepat") ───────────────────────────────────

export interface QuickDraft {
  amount: number;
  type: "income" | "expense";
  categoryId: string | null;
  date: string;
  notes: string | null;
  confidence: number;
  ambiguousFields: string[];
  categoryFrom: "parser" | "history" | null;
}

export interface QuickParseResponse {
  source: "template" | "ai";
  drafts: QuickDraft[];
}

export interface QuickSuggestion {
  notes: string;
  type: "income" | "expense";
  categoryId: string | null;
  amount: number;
  count: number;
}

export const quickEntryApi = {
  capabilities: () =>
    request<{ voice: boolean; receipt: boolean }>("/quick-entry/capabilities"),
  suggestions: () => request<QuickSuggestion[]>("/quick-entry/suggestions"),
  parse: (text: string) =>
    request<QuickParseResponse>("/quick-entry/parse", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  voice: (audio: Blob) => {
    const body = new FormData();
    const ext = audio.type.includes("mp4")
      ? "m4a"
      : audio.type.includes("ogg")
        ? "ogg"
        : "webm";
    body.append("file", audio, `catat.${ext}`);
    return request<QuickParseResponse & { transcript: string }>(
      "/quick-entry/voice",
      { method: "POST", body },
    );
  },
  receipt: (image: Blob, caption?: string) => {
    const body = new FormData();
    body.append("file", image, "struk.jpg");
    if (caption) body.append("caption", caption);
    return request<
      QuickParseResponse & {
        merchantName: string | null;
        paymentStatus: "success" | "pending" | "failed" | "unknown";
      }
    >("/quick-entry/receipt", { method: "POST", body });
  },
};

export async function syncOfflineTransactions(): Promise<number> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
  let synced = 0;
  for (const mutation of await listMutations()) {
    try {
      await request(mutation.path, {
        method: mutation.method,
        body:
          mutation.body === undefined
            ? undefined
            : JSON.stringify(mutation.body),
      });
      await removeMutation(mutation.id);
      synced++;
    } catch (error) {
      if (isNetworkError(error)) break;
      // Keep rejected mutations durable. Silently deleting a 4xx/5xx response
      // loses the user's offline write and makes recovery impossible. The UI
      // surfaces the failure while the queue remains available for retry.
      throw error;
    }
  }
  if (synced && typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent("manifly:offline-synced"));
  return synced;
}

export const tagsApi = {
  getAll: () => request<string[]>("/tags"),
};

export interface PushSettings {
  publicKey: string;
  enabled: boolean;
  time: string;
  days: number[];
}

export const pushApi = {
  getSettings: () => request<PushSettings>("/push/settings"),
  updateSettings: (data: Partial<Omit<PushSettings, "publicKey">>) =>
    request<PushSettings>("/push/settings", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  subscribe: (subscription: PushSubscriptionJSON) =>
    request("/push/subscriptions", {
      method: "POST",
      body: JSON.stringify(subscription),
    }),
  unsubscribe: (endpoint: string) =>
    request("/push/subscriptions", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    }),
};

export interface WaNotificationSettings {
  waProactiveOptIn: boolean;
  notifyMonthlyRecap: boolean;
  notifyOverBudget: boolean;
  notifyDebtDue: boolean;
  notifyDailyInput: boolean;
  dailyInputTime: string;
}

export const waNotificationsApi = {
  get: () => request<WaNotificationSettings>("/users/notifications"),
  update: (data: Partial<WaNotificationSettings>) =>
    request<WaNotificationSettings>("/users/notifications", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
};

export interface MembershipUsage {
  key: string;
  limit: number;
  used: number;
  reserved: number;
  remaining: number;
  periodStart: string;
  periodEnd: string;
  sourcePlanVersion: string;
}

export interface MembershipPlanSummary {
  code: "free" | "lite" | "plus" | "pro";
  name: string;
  version: number;
  priceMonthly: number;
  currency: string;
  entitlements: Record<string, number>;
  pricingNotice: string;
}

export interface MembershipAddonSummary {
  code: "whatsapp-number";
  name: string;
  version: number;
  entitlementKey: string;
  entitlementIncrement: number;
  priceMonthly: number;
  currency: string;
  platformLimit: number | null;
}

export interface ActiveMembershipAddon {
  code: MembershipAddonSummary["code"];
  name: string;
  quantity: number;
  entitlementKey: string;
  entitlementIncrement: number;
  priceMonthly: number;
  currency: string;
}

export interface MembershipSnapshot {
  status: string;
  plan: Pick<
    MembershipPlanSummary,
    "code" | "name" | "version" | "priceMonthly" | "currency"
  >;
  periodStart: string;
  periodEnd: string;
  resetAt: string;
  paidThrough: string | null;
  graceEndsAt: string | null;
  cancelAt: string | null;
  paymentServiceSubscriptionRef: string | null;
  entitlements: Record<string, number>;
  addons: ActiveMembershipAddon[];
  pricingNotice: string;
}

export interface EffectiveEntitlement {
  capability: string;
  limit: number | null;
  unlimited: boolean;
  usage: number;
  upgradeRequired: boolean;
}

export interface EffectiveEntitlementsSnapshot {
  plan: MembershipSnapshot["plan"];
  sourcePlanVersion: string;
  paymentAvailable: boolean;
  entitlements: Record<string, EffectiveEntitlement>;
}

export const membershipApi = {
  get: () => request<MembershipSnapshot>("/membership"),
  plans: () => request<MembershipPlanSummary[]>("/membership/plans"),
  addons: () => request<MembershipAddonSummary[]>("/membership/addons"),
  usage: () => request<MembershipUsage[]>("/membership/usage"),
  entitlements: () =>
    request<EffectiveEntitlementsSnapshot>("/membership/entitlements"),
  updateAddon: (code: MembershipAddonSummary["code"], quantity: number) =>
    request<MembershipSnapshot>(`/membership/addons/${code}`, {
      method: "PUT",
      body: JSON.stringify({ quantity }),
    }),
};

export interface BillingStatus {
  checkoutEnabled: boolean;
  ready: boolean;
  reason: string | null;
  contractVersion: string | null;
}

export interface BillingConfiguration {
  plan: {
    id: string;
    code: "lite" | "plus" | "pro";
    name: string;
    version: number;
    priceMonthly: number;
    currency: string;
    whatsappNumbers: number;
  };
  addons: Array<{
    id: string;
    code: "whatsapp-number";
    name: string;
    version: number;
    quantity: number;
    priceMonthly: number;
    entitlementIncrement: number;
  }>;
}

export interface BillingSummary {
  configuration: BillingConfiguration;
  lineItems: Array<{
    type: "plan" | "addon";
    code: string;
    name: string;
    version: number;
    quantity: number;
    unitAmount: number;
    amount: number;
  }>;
  total: number;
  currency: string;
  interval: "month";
  autoRenew: boolean;
  chargeTiming: string;
  replacementDisclosure: string;
  providerCostNotice: string;
}

export interface BillingCheckout {
  referenceId: string;
  status:
    | "pending"
    | "verifying"
    | "active"
    | "failed"
    | "expired"
    | "cancelled"
    | "retryable";
  checkoutUrl: string | null;
  vaNumber: string | null;
  qrString: string | null;
  paymentMethod: string | null;
  expiresAt: string | null;
  amount: number;
  currency: string;
  configuration: BillingConfiguration;
}

export const billingApi = {
  status: () => request<BillingStatus>("/billing/status"),
  summary: (plan: string, addon = 0) =>
    request<BillingSummary>(
      `/billing/summary?plan=${encodeURIComponent(plan)}&addon=${addon}`,
    ),
  checkout: (data: {
    plan: "lite" | "plus" | "pro";
    addonQuantity: number;
    acceptTerms: boolean;
    acceptPrivacy: boolean;
    acceptRefundPolicy: boolean;
    policyVersion: string;
    idempotencyKey: string;
  }) =>
    request<BillingCheckout>("/billing/checkout", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  checkoutStatus: (referenceId: string) =>
    request<BillingCheckout>(
      `/billing/checkouts/${encodeURIComponent(referenceId)}`,
    ),
  subscription: () =>
    request<{
      membership: MembershipSnapshot;
      subscription: {
        referenceId: string;
        status: string;
        amount: number;
        currency: string;
        periodStart: string | null;
        periodEnd: string | null;
        paidThrough: string | null;
        cancelAt: string | null;
        cycles: Array<{
          reference: string;
          status: string;
          amount: number;
          currency: string;
          paidAt: string | null;
        }>;
      } | null;
    }>("/billing/subscription"),
  cancel: () => request("/billing/cancel", { method: "POST" }),
  resume: () => request("/billing/resume", { method: "POST" }),
  requestRefund: (data: {
    paymentReference: string;
    requestedAmount: number;
    reason: string;
  }) =>
    request<{ id: string; status: string; message: string }>(
      "/billing/refund-requests",
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    ),
};

// ── Backup ────────────────────────────────────────────────────────────────────

export interface BackupData {
  version: 2 | 3 | 4 | 5 | 6;
  exportedAt: string;
  transactions: ApiTransaction[];
  categories: ApiCategory[];
  budgets: unknown[];
  recurrings: unknown[];
  debts: unknown[];
  sharedWalletMembers: unknown[];
  accounts?: ApiAccount[];
  accountShares?: ApiAccountShare[];
  transfers?: ApiTransfer[];
  smartRules?: ApiSmartRule[];
  goals?: ApiGoal[];
  goalContributions?: ApiGoalContribution[];
  forecastScenarios?: unknown[];
  subscriptions?: ApiTrackedSubscription[];
  netWorthItems?: ApiNetWorthItem[];
  netWorthSnapshots?: unknown[];
  avatar?: { mimeType: string; contentBase64: string; version: number } | null;
  whatsappNumbers?: Array<{
    phoneMasked: string;
    label: string;
    isPrimary: boolean;
    notificationsEnabled: boolean;
    linkedAt: string;
    lastInboundAt: string | null;
  }>;
  preferences: Record<string, boolean | string>;
}

export const backupApi = {
  export: () => request<BackupData>("/backup/export"),
  import: (data: BackupData, mode: "merge" | "replace") =>
    request<{ imported: number }>("/backup/import", {
      method: "POST",
      body: JSON.stringify({ data, mode }),
    }),
};

// ── Recurring Transactions ────────────────────────────────────────────────────

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface ApiRecurring {
  id: string;
  userId: string;
  amount: number;
  type: "income" | "expense";
  categoryId: string | null;
  category?: ApiCategory;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
  isActive: boolean;
  notes: string | null;
  /** Card color on the bills page; null is automatic. */
  color?: string | null;
  accountId: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateRecurringInput = Omit<
  ApiRecurring,
  | "id"
  | "userId"
  | "category"
  | "createdAt"
  | "updatedAt"
  | "nextRunDate"
  | "isActive"
>;

export type UpdateRecurringInput = Partial<CreateRecurringInput> & {
  isActive?: boolean;
  nextRunDate?: string;
};

// Accounts, sharing, transfers, smart rules, and financial health (v1.6)
export type AccountType =
  "cash" | "bank" | "e_wallet" | "credit_card" | "other";
export type AccountRole = "owner" | "viewer" | "contributor";

export interface ApiAccount {
  id: string;
  ownerUserId: string;
  owner?: { id: string; name: string; email: string };
  name: string;
  type: AccountType;
  currency: string;
  openingBalance: number;
  balance: number;
  color: string | null;
  icon: string | null;
  /** Card details; only the owner receives the first two. */
  lastFour?: string | null;
  creditLimit?: number | null;
  /** Day of the month a credit card bill is due. */
  dueDay?: number | null;
  isDefault: boolean;
  archivedAt: string | null;
  restrictionReason?: string | null;
  restrictionGraceEndsAt?: string | null;
  restrictedAt?: string | null;
  readOnly?: boolean;
  ownership: "owned" | "shared";
  role: AccountRole;
  shareId: string | null;
  lastActivityAt: string | null;
  createdAt?: string;
}

export interface ApiAccountShare {
  id: string;
  accountId: string;
  invitedEmail: string;
  role: "viewer" | "contributor";
  status: "pending" | "accepted" | "revoked";
  acceptedAt: string | null;
  member?: { id: string; name: string; email: string };
  account?: ApiAccount;
}

export const accountsApi = {
  getAll: () => request<ApiAccount[]>("/accounts"),
  getActive: () => request<{ accountId: string }>("/accounts/active"),
  setActive: (accountId: string) =>
    request<{ accountId: string }>("/accounts/active", {
      method: "PUT",
      body: JSON.stringify({ accountId }),
    }),
  create: (data: {
    name: string;
    type: AccountType;
    currency: string;
    openingBalance: number;
    color?: string | null;
    icon?: string;
    lastFour?: string | null;
    creditLimit?: number | null;
    dueDay?: number | null;
  }) =>
    request<ApiAccount>("/accounts", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (
    id: string,
    data: Partial<
      Pick<
        ApiAccount,
        "name" | "type" | "currency" | "color" | "icon" | "lastFour" | "creditLimit" | "dueDay"
      >
    >,
  ) =>
    request<ApiAccount>(`/accounts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  archive: (id: string) =>
    request<void>(`/accounts/${id}`, { method: "DELETE" }),
  adjust: (id: string, amount: number, reason: string) =>
    request<ApiTransaction>(`/accounts/${id}/adjustments`, {
      method: "POST",
      body: JSON.stringify({ amount, reason }),
    }),
  getShares: (id: string) =>
    request<ApiAccountShare[]>(`/accounts/${id}/shares`),
  invite: (id: string, email: string, role: "viewer" | "contributor") =>
    request<ApiAccountShare>(`/accounts/${id}/shares`, {
      method: "POST",
      body: JSON.stringify({ email, role }),
    }),
  updateShare: (id: string, shareId: string, role: "viewer" | "contributor") =>
    request<ApiAccountShare>(`/accounts/${id}/shares/${shareId}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  revokeShare: (id: string, shareId: string) =>
    request<void>(`/accounts/${id}/shares/${shareId}`, { method: "DELETE" }),
  invitations: () => request<ApiAccountShare[]>("/account-invitations"),
  acceptInvitation: (token: string) =>
    request<ApiAccountShare>(`/account-invitations/${token}/accept`, {
      method: "POST",
    }),
  declineInvitation: (token: string) =>
    request<void>(`/account-invitations/${token}/decline`, { method: "POST" }),
  leave: (shareId: string) =>
    request<void>(`/account-invitations/${shareId}/leave`, {
      method: "DELETE",
    }),
};

export interface ApiTransfer {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  sourceAccount?: ApiAccount;
  destinationAccount?: ApiAccount;
  sourceAmount: number;
  destinationAmount: number;
  exchangeRate: number;
  date: string;
  notes: string | null;
}

export const transfersApi = {
  getAll: () => request<ApiTransfer[]>("/transfers"),
  create: (
    data: Omit<ApiTransfer, "id" | "sourceAccount" | "destinationAccount"> & {
      idempotencyKey?: string;
      /** Bank fee on top of the amount; recorded as its own expense. */
      adminFee?: number;
    },
  ) =>
    request<ApiTransfer>("/transfers", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/transfers/${id}`, { method: "DELETE" }),
};

/** A transfer between own pockets that repeats; recorded once it is due. */
export interface ApiRecurringTransfer {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: number;
  /** Per run; 0 when there is none. */
  adminFee: number;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
  isActive: boolean;
  notes: string | null;
}

type RecurringTransferSchedule = Pick<
  ApiRecurringTransfer,
  "sourceAccountId" | "adminFee" | "frequency" | "startDate" | "endDate" | "notes"
>;

export type CreateRecurringTransfersInput = RecurringTransferSchedule & {
  items: Array<Pick<ApiRecurringTransfer, "destinationAccountId" | "amount">>;
};

export type UpdateRecurringTransferInput = Partial<
  Omit<ApiRecurringTransfer, "id" | "nextRunDate">
>;

export const recurringTransfersApi = {
  getAll: () => request<ApiRecurringTransfer[]>("/recurring-transfers"),
  create: (data: CreateRecurringTransfersInput) =>
    request<ApiRecurringTransfer[]>("/recurring-transfers", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: UpdateRecurringTransferInput) =>
    request<ApiRecurringTransfer>(`/recurring-transfers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/recurring-transfers/${id}`, { method: "DELETE" }),
  /** Records every run that is due; safe to repeat. */
  run: () =>
    request<{ recorded: number; failed: Array<{ id: string; message: string }> }>(
      "/recurring-transfers/run",
      { method: "POST" },
    ),
};

export interface ApiSmartRule {
  id: string;
  name: string;
  conditions: {
    descriptionContains?: string;
    source?: string;
    accountId?: string;
    minAmount?: number;
    maxAmount?: number;
    type?: "income" | "expense";
  };
  actions: {
    categoryId?: string;
    tags?: string[];
    normalizedDescription?: string;
  };
  priority: number;
  active: boolean;
  stopOnMatch: boolean;
}

export const smartRulesApi = {
  getAll: () => request<ApiSmartRule[]>("/smart-rules"),
  suggestions: () =>
    request<
      Array<{
        merchant: string;
        occurrences: number;
        conditions: ApiSmartRule["conditions"];
        actions: ApiSmartRule["actions"];
      }>
    >("/smart-rules/suggestions"),
  create: (data: Omit<ApiSmartRule, "id">) =>
    request<ApiSmartRule>("/smart-rules", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<Omit<ApiSmartRule, "id">>) =>
    request<ApiSmartRule>(`/smart-rules/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/smart-rules/${id}`, { method: "DELETE" }),
  preview: (id: string) =>
    request<{ count: number; sample: ApiTransaction[] }>(
      `/smart-rules/${id}/preview`,
      { method: "POST" },
    ),
  apply: (id: string) =>
    request<{ batchId: string; affected: number; reversibleUntil: string }>(
      `/smart-rules/${id}/apply`,
      { method: "POST" },
    ),
  undo: (batchId: string) =>
    request<{ restored: number }>(`/smart-rules/batches/${batchId}/undo`, {
      method: "POST",
    }),
};

export interface ApiFinancialHealth {
  enabled: boolean;
  period: string;
  score?: number | null;
  components?: Record<
    string,
    { score: number | null; weight: number; reason: string; value?: number }
  >;
  formulaVersion?: string;
  dataQuality?: {
    sufficient: boolean;
    transactionCount: number;
    reasons: string[];
  };
  comparison?: { period: string; score: number | null; change: number | null };
  recommendations?: string[];
}

export const financialHealthApi = {
  get: (period?: string) =>
    request<ApiFinancialHealth>(
      `/financial-health${period ? `?period=${period}` : ""}`,
    ),
  setEnabled: (enabled: boolean) =>
    request<{ enabled: boolean }>("/financial-health/preference", {
      method: "PUT",
      body: JSON.stringify({ enabled }),
    }),
};

// ── Exchange rates ────────────────────────────────────────────────────────────

export interface ApiRateTable {
  base: string;
  /** Unit mata uang tujuan per 1 unit `base`. Memuat `base` sendiri = 1. */
  rates: Partial<Record<CurrencyCode, number>>;
  observedAt: string | null;
  source: string | null;
  /** Kurs lebih tua dari 24 jam atau belum pernah berhasil di-refresh. */
  stale: boolean;
}

export const exchangeRatesApi = {
  get: (base: CurrencyCode = "IDR") =>
    request<ApiRateTable>(`/exchange-rates?base=${base}`),
};

// ── Debts ─────────────────────────────────────────────────────────────────────

export interface ApiDebt {
  id: string;
  direction: "owed_to_me" | "i_owe";
  amount: number;
  counterpartyName: string;
  notes: string | null;
  dueDate: string | null;
  settledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDebtInput {
  direction: "owed_to_me" | "i_owe";
  amount: number;
  counterpartyName: string;
  notes?: string;
  dueDate?: string;
}

/** `null` clears an optional field. */
export interface UpdateDebtInput {
  direction?: ApiDebt["direction"];
  amount?: number;
  counterpartyName?: string;
  notes?: string | null;
  dueDate?: string | null;
}

export const debtsApi = {
  getAll: (status?: "active" | "settled") => {
    const qs = status ? `?status=${status}` : "";
    return request<ApiDebt[]>(`/debts${qs}`);
  },
  create: (data: CreateDebtInput) =>
    request<ApiDebt>("/debts", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: UpdateDebtInput) =>
    request<ApiDebt>(`/debts/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  settle: (id: string) =>
    request<ApiDebt>(`/debts/${id}/settle`, { method: "PATCH" }),
  unsettle: (id: string) =>
    request<ApiDebt>(`/debts/${id}/unsettle`, { method: "PATCH" }),
  delete: (id: string) => request<void>(`/debts/${id}`, { method: "DELETE" }),
};

// ── Recurring ─────────────────────────────────────────────────────────────────

export const recurringApi = {
  getAll: () => request<ApiRecurring[]>("/recurring"),
  create: (data: CreateRecurringInput) =>
    request<ApiRecurring>("/recurring", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: UpdateRecurringInput) =>
    request<ApiRecurring>(`/recurring/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/recurring/${id}`, { method: "DELETE" }),
};

// ── Planning v1.9 ─────────────────────────────────────────────────────────

export type GoalStatus = "active" | "paused" | "completed" | "cancelled";

export interface ApiGoalContribution {
  id: string;
  amount: number;
  kind: "add" | "subtract" | "correction";
  date: string;
  notes: string | null;
  createdAt: string;
}

export interface ApiGoal {
  id: string;
  name: string;
  targetAmount: number;
  currency: string;
  targetDate: string | null;
  icon: string | null;
  priority: number;
  accountId: string | null;
  status: GoalStatus;
  reminderEnabled: boolean;
  progress: number;
  remaining: number;
  percentage: number;
  neededWeekly: number | null;
  neededMonthly: number | null;
  contributions: ApiGoalContribution[];
}

export const goalsApi = {
  list: () => request<ApiGoal[]>("/goals"),
  create: (data: {
    name: string;
    targetAmount: number;
    currency: string;
    targetDate?: string;
    icon?: string;
    priority?: number;
    accountId?: string;
    reminderEnabled?: boolean;
  }) =>
    request<ApiGoal>("/goals", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<ApiGoal>) =>
    request<ApiGoal>(`/goals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  contribute: (
    id: string,
    data: {
      amount: number;
      kind: "add" | "subtract" | "correction";
      date: string;
      idempotencyKey: string;
      notes?: string;
      sourceAccountId?: string;
    },
  ) =>
    request<ApiGoalContribution>(`/goals/${id}/contributions`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export interface ApiForecast {
  horizon: 30 | 60 | 90;
  currency: string;
  accountId: string | null;
  generatedAt: string;
  startingBalance: number;
  endingBalance: number;
  lowestBalance: number;
  negativeRisk: boolean;
  dataQuality: { level: "low" | "medium" | "high"; transactionCount: number };
  assumptions: string[];
  points: Array<{
    date: string;
    balance: number;
    confirmedIncome: number;
    confirmedExpense: number;
    estimatedIncome: number;
    estimatedExpense: number;
    events: string[];
  }>;
}

export const forecastApi = {
  get: (
    horizon: 30 | 60 | 90 = 30,
    accountId?: string,
    scenarioId?: string,
  ) => {
    const params = new URLSearchParams({ horizon: String(horizon) });
    if (accountId) params.set("accountId", accountId);
    if (scenarioId) params.set("scenarioId", scenarioId);
    return request<ApiForecast>(`/forecast?${params}`);
  },
  createScenario: (data: {
    horizon: 30 | 60 | 90;
    accountId?: string;
    overrides: Record<string, number>;
  }) =>
    request<{ id: string; expiresAt: string }>("/forecast/scenarios", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deleteScenario: (id: string) =>
    request<void>(`/forecast/scenarios/${id}`, { method: "DELETE" }),
};

export interface PlanningAssistantAnswer {
  answer: string;
  generatedAt: string;
  disclosure: string;
}

export const planningAssistantApi = {
  ask: (question: string, consentAccepted: boolean) =>
    request<PlanningAssistantAnswer>("/planning/assistant", {
      method: "POST",
      body: JSON.stringify({ question, consentAccepted }),
    }),
};

export interface ApiTrackedSubscription {
  id: string;
  merchant: string;
  amount: number;
  currency: string;
  frequency: "weekly" | "monthly" | "yearly" | "custom";
  intervalDays: number | null;
  nextChargeAt: string;
  /** First charge from today on that is not paid or skipped yet. */
  upcomingAt?: string;
  color?: string | null;
  accountId: string;
  categoryId: string | null;
  status: "active" | "paused" | "cancelled";
  reminderEnabled: boolean;
  reminderLeadDays?: number;
  monthlyCost?: number;
  annualCost?: number;
}

export interface SubscriptionCandidate extends Omit<
  ApiTrackedSubscription,
  "id" | "status" | "reminderEnabled"
> {
  occurrences: number;
  possiblePriceIncrease: boolean;
}

export const trackedSubscriptionsApi = {
  list: () => request<ApiTrackedSubscription[]>("/subscriptions"),
  create: (data: Omit<ApiTrackedSubscription, "id" | "status">) =>
    request<ApiTrackedSubscription>("/subscriptions", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<ApiTrackedSubscription>) =>
    request<ApiTrackedSubscription>(`/subscriptions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  detect: () =>
    request<SubscriptionCandidate[]>("/subscriptions/detect", {
      method: "POST",
    }),
};

export interface BillRef {
  source: "subscription" | "recurring";
  sourceId: string;
  dueDate: string;
}

/** One due date of a subscription or a recurring expense. */
export interface ApiBill extends BillRef {
  name: string;
  currency: string;
  accountId: string | null;
  accountName: string | null;
  categoryId: string | null;
  category: { name: string; icon: string | null; color: string } | null;
  frequency: string;
  /** The chosen card color; null is automatic. */
  color: string | null;
  createdAt: string;
  amount: number;
  status: "unpaid" | "paid" | "skipped";
  paidOn: string | null;
  transactionId: string | null;
}

export interface ApiBillMonth {
  month: string;
  today: string;
  items: ApiBill[];
  /** One row per currency; skipped bills are not counted. */
  summary: Array<{
    currency: string;
    total: number;
    paid: number;
    remaining: number;
    count: number;
    paidCount: number;
  }>;
  /** Bills from before this month that are still open. */
  earlier: { count: number; month: string } | null;
  creditCards: Array<{
    accountId: string;
    name: string;
    currency: string;
    amount: number;
    dueDate: string | null;
  }>;
}

export const billsApi = {
  month: (month: string) => request<ApiBillMonth>(`/bills?month=${month}`),
  pay: (
    data: BillRef & {
      amount?: number;
      paidOn?: string;
      accountId?: string;
      categoryId?: string;
      /** False when the payment was recorded as an expense already. */
      record?: boolean;
    },
  ) => request<unknown>("/bills/pay", { method: "POST", body: JSON.stringify(data) }),
  skip: (ref: BillRef) =>
    request<unknown>("/bills/skip", { method: "POST", body: JSON.stringify(ref) }),
  undo: (ref: BillRef) =>
    request<void>("/bills/undo", { method: "POST", body: JSON.stringify(ref) }),
};

export interface ApiNetWorthItem {
  id: string;
  type: "asset" | "liability";
  name: string;
  kind: string;
  value: number;
  currency: string;
  valuedAt: string;
  excluded: boolean;
  notes: string | null;
}

export interface ApiNetWorth {
  date: string;
  currency: string;
  assets: number;
  liabilities: number;
  netWorth: number;
  breakdown: Record<string, number>;
  items: ApiNetWorthItem[];
  history: Array<{ date: string; netWorth: number }>;
  /** Mata uang yang dikonversi ke `currency`; membuat total jadi perkiraan. */
  convertedCurrencies: string[];
  /** Mata uang yang dilewati karena belum ada kurs tersimpan. */
  excludedCurrencies: string[];
  approximate: boolean;
  rateSnapshot: Record<
    string,
    { rate: number; observedAt: string | null; source: string | null }
  >;
  provenance: string;
}

export const netWorthApi = {
  get: (currency = "IDR") =>
    request<ApiNetWorth>(`/net-worth?currency=${currency}`),
  createItem: (
    type: "assets" | "liabilities",
    data: Omit<ApiNetWorthItem, "id" | "type">,
  ) =>
    request<ApiNetWorthItem>(`/net-worth/${type}`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateItem: (id: string, data: Partial<ApiNetWorthItem>) =>
    request<ApiNetWorthItem>(`/net-worth/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteItem: (id: string) =>
    request<void>(`/net-worth/items/${id}`, { method: "DELETE" }),
};

export interface ApiAnalyticsPeriod {
  period: "1m" | "3m" | "6m" | "12m";
  granularity: "day" | "month";
  from: string;
  to: string;
  summary: {
    totalIncome: number;
    totalExpense: number;
    net: number;
    transactionCount: number;
  };
  comparison: {
    from: string;
    to: string;
    totalIncome: number;
    totalExpense: number;
    net: number;
    transactionCount: number;
  };
  buckets: Array<{ key: string; income: number; expense: number; net: number }>;
}

export const analyticsApi = {
  get: (period: ApiAnalyticsPeriod["period"], accountId?: string) => {
    const params = new URLSearchParams({ period });
    if (accountId) params.set("accountId", accountId);
    return request<ApiAnalyticsPeriod>(`/analytics?${params}`);
  },
};

// ── Shared Wallet ─────────────────────────────────────────────────────────────

export interface ApiWalletMember {
  id: string;
  ownerUserId: string;
  memberUserId: string | null;
  memberEmail: string | null;
  memberWaPhone: string | null;
  inviteToken: string | null;
  inviteExpiresAt?: string | null;
  acceptedAt: string | null;
  createdAt: string;
  owner?: { id: string; name: string; email: string };
  member?: { id: string; name: string; email: string } | null;
}

export const sharedWalletApi = {
  getMyMembers: () => request<ApiWalletMember[]>("/shared-wallet/members"),
  getSharedWithMe: () =>
    request<ApiWalletMember[]>("/shared-wallet/shared-with-me"),
  invite: (phone: string) =>
    request<ApiWalletMember>("/shared-wallet/invite", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  accept: (token: string) =>
    request<ApiWalletMember>(`/shared-wallet/accept/${token}`, {
      method: "POST",
    }),
  removeMember: (id: string) =>
    request<void>(`/shared-wallet/members/${id}`, { method: "DELETE" }),
  leave: (id: string) =>
    request<void>(`/shared-wallet/leave/${id}`, { method: "DELETE" }),
  // SHARE-04: id→name of people who may appear as recordedBy on my wallet
  getRecorders: () =>
    request<{ id: string; name: string }[]>("/shared-wallet/recorders"),
  // SHARE-03: owner's categories + record a transaction into their wallet
  getOwnerCategories: (ownerId: string) =>
    request<ApiCategory[]>(`/shared-wallet/${ownerId}/categories`),
  recordForOwner: (
    ownerId: string,
    data: {
      amount: number;
      type: "income" | "expense";
      categoryId: string;
      date: string;
      notes?: string;
    },
  ) =>
    request<ApiTransaction>(`/shared-wallet/${ownerId}/transactions`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
