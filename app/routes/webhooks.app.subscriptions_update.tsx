import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { normalizePlanKey, saveShopPlan } from "../lib/billing.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticate.webhook(request);
  const sub = (payload as any)?.app_subscription;
  console.log(
    `[webhook] ${topic} for ${shop}: ${JSON.stringify(sub || payload)}`,
  );

  if (sub && shop) {
    const status = String(sub.status || "").toUpperCase();
    const chargeId = sub.admin_graphql_api_id
      ? String(sub.admin_graphql_api_id).split("/").pop() || null
      : null;

    if (status === "ACTIVE" || status === "ACCEPTED") {
      const planKey =
        normalizePlanKey(sub.plan_handle) ||
        normalizePlanKey(sub.name) ||
        "free";
      await saveShopPlan(shop, planKey, sub.name || null, chargeId);
    } else if (
      status === "CANCELLED" ||
      status === "DECLINED" ||
      status === "EXPIRED" ||
      status === "FROZEN"
    ) {
      const current = await db.shopPlan.findUnique({ where: { shop } });
      if (
        current &&
        (!current.chargeId || !chargeId || current.chargeId === chargeId)
      ) {
        await saveShopPlan(shop, "free", "Free", null);
      }
    }
  }

  return new Response(null, { status: 200 });
};
