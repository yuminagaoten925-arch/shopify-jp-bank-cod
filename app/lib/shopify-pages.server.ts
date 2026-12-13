import db from "../db.server";

export interface PublishPageResult {
  ok: boolean;
  actionType?: "CREATED" | "UPDATED";
  pageId?: string;
  handle?: string;
  storefrontUrl?: string;
  error?: string;
}

const PAGE_HANDLE = "payment-bank-cod-guide";
const PAGE_TITLE = "銀行振込・代金引換のお支払いガイド";

export async function publishPaymentGuidePage(
  admin: any,
  shop: string,
  htmlBody: string,
  existingPageId?: string,
): Promise<PublishPageResult> {
  let targetPageId = (existingPageId || "").trim();

  if (!targetPageId) {
    try {
      const findRes = await admin.graphql(
        `#graphql
        query FindPaymentGuidePage($query: String!) {
          pages(first: 5, query: $query) {
            nodes { id handle title }
          }
        }`,
        { variables: { query: `handle:${PAGE_HANDLE}` } },
      );
      const findJson = await findRes.json();
      const exact = (findJson?.data?.pages?.nodes || []).find(
        (n: any) => n.handle === PAGE_HANDLE,
      );
      if (exact?.id) targetPageId = exact.id;
    } catch (err) {
      console.warn(`[pages] Failed checking existing page:`, err);
    }
  }

  if (targetPageId) {
    try {
      const updRes = await admin.graphql(
        `#graphql
        mutation UpdatePaymentGuidePage($id: ID!, $page: PageUpdateInput!) {
          pageUpdate(id: $id, page: $page) {
            page { id handle title }
            userErrors { field message }
          }
        }`,
        {
          variables: {
            id: targetPageId,
            page: {
              title: PAGE_TITLE,
              handle: PAGE_HANDLE,
              body: htmlBody,
              isPublished: true,
            },
          },
        },
      );
      const updJson = await updRes.json();
      const errs = updJson?.data?.pageUpdate?.userErrors || [];
      const page = updJson?.data?.pageUpdate?.page;
      if (page?.id && errs.length === 0) {
        await recordPublish(shop, page.id, page.handle || PAGE_HANDLE, "UPDATED");
        return {
          ok: true,
          actionType: "UPDATED",
          pageId: page.id,
          handle: page.handle || PAGE_HANDLE,
          storefrontUrl: `https://${shop}/pages/${page.handle || PAGE_HANDLE}`,
        };
      }
    } catch (err) {
      console.warn(`[pages] pageUpdate fallback to create:`, err);
    }
  }

  try {
    const createRes = await admin.graphql(
      `#graphql
      mutation CreatePaymentGuidePage($page: PageCreateInput!) {
        pageCreate(page: $page) {
          page { id handle title }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          page: {
            title: PAGE_TITLE,
            handle: PAGE_HANDLE,
            body: htmlBody,
            isPublished: true,
          },
        },
      },
    );
    const createJson = await createRes.json();
    const errs = createJson?.data?.pageCreate?.userErrors || [];
    const page = createJson?.data?.pageCreate?.page;
    if (!page?.id || errs.length > 0) {
      return {
        ok: false,
        error: errs.map((e: any) => e.message).join(" / ") || "GraphQL pageCreate error",
      };
    }
    await recordPublish(shop, page.id, page.handle || PAGE_HANDLE, "CREATED");
    return {
      ok: true,
      actionType: "CREATED",
      pageId: page.id,
      handle: page.handle || PAGE_HANDLE,
      storefrontUrl: `https://${shop}/pages/${page.handle || PAGE_HANDLE}`,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed calling Shopify pageCreate API." };
  }
}

async function recordPublish(
  shop: string,
  pageId: string,
  pageHandle: string,
  actionType: "CREATED" | "UPDATED",
) {
  await db.paymentGuideConfig.upsert({
    where: { shop },
    update: { paymentGuidePageId: pageId },
    create: { shop, paymentGuidePageId: pageId },
  });
  await db.guidePublishLog.create({
    data: { shop, pageType: "payment_guide", pageHandle, pageId, actionType },
  });
}
