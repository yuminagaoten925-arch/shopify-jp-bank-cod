import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received mandatory privacy webhook ${topic} for ${shop}`);
  const cleanups: Array<[string, () => Promise<unknown>]> = [
    ["guidePublishLog", () => db.guidePublishLog.deleteMany({ where: { shop } })],
    ["paymentGuideConfig", () => db.paymentGuideConfig.deleteMany({ where: { shop } })],
    ["shopPlan", () => db.shopPlan.deleteMany({ where: { shop } })],
    ["session", () => db.session.deleteMany({ where: { shop } })],
  ];
  for (const [label, fn] of cleanups) {
    try {
      await fn();
    } catch (err) {
      console.warn(`[webhook] ${topic} ${label} cleanup warning for ${shop}:`, err);
    }
  }
  return new Response(null, { status: 200 });
};
