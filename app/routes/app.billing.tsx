import type { LoaderFunctionArgs } from "react-router";
import { data as jsonResponse, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import {
  getActivePlan,
  getManagedPricingUrl,
  PLANS,
  type PlanDefinition,
} from "../lib/billing.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const state = await getActivePlan(admin, session.shop);
  const currentPlan = PLANS[state.planKey];
  const pricingPlansUrl = getManagedPricingUrl(session.shop, state.appHandle);

  return jsonResponse(
    {
      shop: session.shop,
      currentPlan,
      subscriptionName: state.subscriptionName,
      pricingPlansUrl,
      plans: Object.values(PLANS),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
};

export default function BillingPage() {
  const { currentPlan, subscriptionName, pricingPlansUrl, plans } =
    useLoaderData<typeof loader>();

  return (
    <s-page heading="料金プラン（Shopify公式マネージド課金）">
      <s-stack direction="block" gap="large">
        <s-section heading="現在のプラン">
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="base">
              <s-badge tone={currentPlan.key === "free" ? "info" : "success"}>
                {currentPlan.jpName}
              </s-badge>
              <s-text>
                月額：${currentPlan.priceUsd} USD（売上コミッション 0%）
              </s-text>
            </s-stack>
            {subscriptionName && (
              <s-text tone="neutral">有効なサブスクリプション：{subscriptionName}</s-text>
            )}
            <div>
              <s-button variant="primary" href={pricingPlansUrl} target="_top">
                Shopify公式プラン選択画面を開く
              </s-button>
            </div>
          </s-stack>
        </s-section>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: 16,
          }}
        >
          {(plans as PlanDefinition[]).map((plan) => {
            const isCurrent = plan.key === currentPlan.key;
            return (
              <div
                key={plan.key}
                style={{
                  background: "#ffffff",
                  border: isCurrent ? "2px solid #008060" : "1px solid #e5e7eb",
                  borderRadius: 12,
                  padding: 20,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{plan.jpName}</h3>
                    {isCurrent && <s-badge tone="success">利用中</s-badge>}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, margin: "12px 0 4px 0" }}>
                    ${plan.priceUsd}
                    <span style={{ fontSize: 13, fontWeight: 500, color: "#6b7280" }}> /月</span>
                  </div>
                  {plan.trialDays > 0 && (
                    <div style={{ fontSize: 12, color: "#059669", fontWeight: 600, marginBottom: 10 }}>
                      {plan.trialDays}日間 無料トライアル付き
                    </div>
                  )}
                  <ul style={{ paddingLeft: 18, margin: "12px 0", fontSize: 13, lineHeight: 1.7, color: "#374151" }}>
                    {plan.features.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>

                <div style={{ marginTop: 16 }}>
                  {isCurrent ? (
                    <s-button href={pricingPlansUrl} target="_top">
                      プランを変更・管理
                    </s-button>
                  ) : (
                    <s-button variant="primary" href={pricingPlansUrl} target="_top">
                      {plan.priceUsd === 0 ? "無料プランへ変更" : `${plan.jpName} を試す`}
                    </s-button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </s-stack>
    </s-page>
  );
}
