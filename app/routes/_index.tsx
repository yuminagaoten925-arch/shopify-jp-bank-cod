import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop") || url.searchParams.get("host")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return null;
};

export default function Landing() {
  return (
    <main style={{ maxWidth: 820, margin: "48px auto", padding: "0 20px", fontFamily: "'Hiragino Kaku Gothic ProN', system-ui, sans-serif", lineHeight: 1.75, color: "#111827" }}>
      <h1 style={{ fontSize: 30, marginBottom: 8 }}>JP Bank &amp; COD Guide</h1>
      <p style={{ color: "#4b5563", fontSize: 16 }}>
        日本のShopifyストア向けに、<strong>銀行振込口座ガイド</strong>・<strong>ヤマト/佐川/日本郵便の代金引換（代引き）手数料表</strong>・<strong>法人請求書払い案内</strong>をワンクリック公開し、OS 2.0商品/カートブロックでカゴ落ちを防ぐゼロ顧客データ権限アプリです。
      </p>
      <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
        <a href="/demo" style={{ padding: "10px 18px", background: "#1b365d", color: "#fff", borderRadius: 8, textDecoration: "none", fontWeight: 700 }}>出力サンプルを見る</a>
        <a href="/privacy" style={{ padding: "10px 18px", border: "1px solid #d1d5db", color: "#111827", borderRadius: 8, textDecoration: "none" }}>プライバシーポリシー</a>
        <a href="/support" style={{ padding: "10px 18px", border: "1px solid #d1d5db", color: "#111827", borderRadius: 8, textDecoration: "none" }}>サポート</a>
      </div>
    </main>
  );
}
