import db from "../db.server";

export type PlanKey = "free" | "starter" | "business";

export interface PlanDefinition {
  key: PlanKey;
  name: string;
  jpName: string;
  priceUsd: number;
  trialDays: number;
  allowB2bAndSecondaryBank: boolean;
  allowBilingual: boolean;
  features: string[];
}

export const PLANS: Record<PlanKey, PlanDefinition> = {
  free: {
    key: "free",
    name: "Free",
    jpName: "無料プラン（Free）",
    priceUsd: 0,
    trialDays: 0,
    allowB2bAndSecondaryBank: false,
    allowBilingual: false,
    features: [
      "銀行振込口座ガイド＋ヤマト/佐川/日本郵便 代引き手数料表の自動生成",
      "Shopifyストアへ /pages/payment-bank-cod-guide をワンクリック公開",
      "OS 2.0 商品ページ・カートページ用「銀行振込・代引き案内」ブロック",
      "受保護顧客データ権限ゼロ（安全・軽量設計）",
    ],
  },
  starter: {
    key: "starter",
    name: "JP Bank & COD Guide - Starter",
    jpName: "スターター（Starter・一番人気）",
    priceUsd: 4.99,
    trialDays: 7,
    allowB2bAndSecondaryBank: true,
    allowBilingual: false,
    features: [
      "無料プランの全機能＋複数振込口座・備考欄の掲載",
      "法人・官公庁向け 請求書払い（掛売）ガイドセクション解放",
      "送料無料・代引き手数料無料しきい値バナー自動表示",
      "7日間の無料トライアル付き（売上コミッション 0%）",
    ],
  },
  business: {
    key: "business",
    name: "JP Bank & COD Guide - Business",
    jpName: "ビジネス（Business・法人/制作会社）",
    priceUsd: 9.99,
    trialDays: 7,
    allowB2bAndSecondaryBank: true,
    allowBilingual: true,
    features: [
      "スターターの全機能＋越境EC向け 日英バイリンガル併記モード",
      "決済ページ公開履歴・監査ログ保存（社内承認・決済審査対応）",
      "大阪開発チームによる優先日本語サポート",
      "7日間の無料トライアル付き",
    ],
  },
};

export const DEFAULT_APP_HANDLE = "jp-bank-cod-guide";

const PLAN_PRIORITY: Record<PlanKey, number> = {
  free: 0,
  starter: 1,
  business: 2,
};

export function normalizePlanKey(raw?: string | null): PlanKey | null {
  if (!raw) return null;
  const lower = String(raw).trim().toLowerCase();
  if (!lower) return null;
  if (lower === "business" || lower.includes("business")) return "business";
  if (lower === "starter" || lower.includes("starter") || lower.includes("pro")) {
    return "starter";
  }
  if (lower === "free" || lower.includes("free") || lower.includes("test")) {
    return "free";
  }
  return null;
}

export function resolvePlanKeyFromSub(sub: any): PlanKey {
  const byName = normalizePlanKey(sub?.name);
  if (byName) return byName;

  const amount = Number(
    sub?.lineItems?.[0]?.plan?.pricingDetails?.price?.amount ?? 0,
  );
  if (amount >= 12) return "business";
  if (amount > 0) return "starter";
  return "free";
}

export function getManagedPricingUrl(
  shop: string,
  appHandle = DEFAULT_APP_HANDLE,
): string {
  const storeHandle = shop
    .replace(/^https?:\/\//i, "")
    .replace(/\.myshopify\.com.*$/i, "")
    .replace(/\/.*$/, "");
  return `https://admin.shopify.com/store/${encodeURIComponent(storeHandle)}/charges/${encodeURIComponent(appHandle)}/pricing_plans`;
}

export async function saveShopPlan(
  shop: string,
  planKey: PlanKey,
  subscriptionName?: string | null,
  chargeId?: string | null,
): Promise<void> {
  if (!shop) return;
  try {
    await db.shopPlan.upsert({
      where: { shop },
      update: {
        planKey,
        subscriptionName: subscriptionName ?? PLANS[planKey].name,
        ...(chargeId ? { chargeId } : {}),
      },
      create: {
        shop,
        planKey,
        subscriptionName: subscriptionName ?? PLANS[planKey].name,
        chargeId: chargeId ?? null,
      },
    });
  } catch (err) {
    console.warn(`[billing] Failed persisting shopPlan for ${shop}:`, err);
  }
}

export async function recordPlanFromRedirect(
  shop: string,
  planHandle: string | null,
  chargeId: string | null,
): Promise<PlanKey | null> {
  const resolved = normalizePlanKey(planHandle);
  if (!resolved || !shop) return null;
  await saveShopPlan(shop, resolved, PLANS[resolved].name, chargeId);
  return resolved;
}

export async function getActivePlan(
  admin: any,
  shop?: string,
): Promise<{
  planKey: PlanKey;
  subscriptionName: string | null;
  appHandle: string;
}> {
  let appHandle = DEFAULT_APP_HANDLE;
  let gqlPlan: { planKey: PlanKey; subscriptionName: string } | null = null;

  try {
    const res = await admin.graphql(`#graphql
      query GetActiveSubscriptions {
        currentAppInstallation {
          app {
            handle
          }
          activeSubscriptions {
            id
            name
            status
            test
            createdAt
            lineItems {
              plan {
                pricingDetails {
                  __typename
                  ... on AppRecurringPricing {
                    price {
                      amount
                      currencyCode
                    }
                  }
                }
              }
            }
          }
        }
      }
    `);
    const json = await res.json();
    const installation = json?.data?.currentAppInstallation;
    appHandle = installation?.app?.handle || DEFAULT_APP_HANDLE;
    const subs: any[] = installation?.activeSubscriptions || [];

    const liveSubs = subs.filter(
      (s: any) => s.status === "ACTIVE" || s.status === "ACCEPTED" || !s.status,
    );

    if (liveSubs.length > 0) {
      const ranked = [...liveSubs]
        .map((s) => ({
          sub: s,
          planKey: resolvePlanKeyFromSub(s),
          ts: s.createdAt ? Date.parse(s.createdAt) || 0 : 0,
        }))
        .sort((a, b) => {
          if (b.ts !== a.ts) return b.ts - a.ts;
          return PLAN_PRIORITY[b.planKey] - PLAN_PRIORITY[a.planKey];
        });

      const best = ranked[0];
      gqlPlan = {
        planKey: best.planKey,
        subscriptionName: best.sub.name || PLANS[best.planKey].name,
      };
    }
  } catch (err) {
    console.error("Failed reading active subscriptions:", err);
  }

  if (gqlPlan && gqlPlan.planKey !== "free") {
    if (shop) {
      await saveShopPlan(shop, gqlPlan.planKey, gqlPlan.subscriptionName);
    }
    return {
      planKey: gqlPlan.planKey,
      subscriptionName: gqlPlan.subscriptionName,
      appHandle,
    };
  }

  if (shop) {
    try {
      const stored = await db.shopPlan.findUnique({ where: { shop } });
      const storedKey = normalizePlanKey(stored?.planKey);
      if (storedKey && storedKey !== "free") {
        return {
          planKey: storedKey,
          subscriptionName: stored?.subscriptionName || PLANS[storedKey].name,
          appHandle,
        };
      }
    } catch {
      // ignore
    }
  }

  return {
    planKey: "free",
    subscriptionName: gqlPlan?.subscriptionName || null,
    appHandle,
  };
}
