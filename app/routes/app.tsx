import { useEffect } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import {
  isRouteErrorResponse,
  Outlet,
  useLoaderData,
  useRouteError,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { recordPlanFromRedirect } from "../lib/billing.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const planHandle = url.searchParams.get("plan_handle");
  const chargeId = url.searchParams.get("charge_id");
  if (planHandle) {
    await recordPlanFromRedirect(session.shop, planHandle, chargeId);
  }
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

function SessionTokenPing() {
  const shopify = useAppBridge();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await shopify.idToken();
        if (!cancelled && token) {
          await fetch("/app/ping", {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      } catch {
        // ignore mount race
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shopify]);
  return null;
}

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  return (
    <AppProvider apiKey={apiKey}>
      <SessionTokenPing />
      <s-app-nav>
        <s-link href="/app">振込・代引き設定</s-link>
        <s-link href="/app/billing">料金プラン</s-link>
      </s-app-nav>
      <Outlet />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error)) {
    return (
      <div
        dangerouslySetInnerHTML={{
          __html: typeof error.data === "string" ? error.data : "Handling response",
        }}
      />
    );
  }
  return boundary.error(error);
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
