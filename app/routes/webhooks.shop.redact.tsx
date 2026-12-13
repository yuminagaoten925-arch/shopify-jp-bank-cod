import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received mandatory privacy webhook ${topic} for ${shop}`);
  await db.legalPublishLog.deleteMany({ where: { shop } });
  await db.tokushohoProfile.deleteMany({ where: { shop } });
  await db.shopPlan.deleteMany({ where: { shop } });
  await db.session.deleteMany({ where: { shop } });
  return new Response(null, { status: 200 });
};
