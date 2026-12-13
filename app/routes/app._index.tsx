import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import {
  data as jsonResponse,
  Form,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { getActivePlan, PLANS } from "../lib/billing.server";
import {
  calculateCodFee,
  calculateReadinessScore,
  COD_CARRIER_PRESETS,
  renderPaymentGuideHtml,
  type PaymentGuideData,
} from "../lib/payment-guide";
import { publishPaymentGuidePage } from "../lib/shopify-pages.server";

function toData(row: any): PaymentGuideData {
  return {
    enableBankTransfer: row?.enableBankTransfer ?? true,
    bankName: row?.bankName || "",
    branchName: row?.branchName || "",
    accountType: row?.accountType || "普通",
    accountNumber: row?.accountNumber || "",
    accountHolderKana: row?.accountHolderKana || "",
    secondaryBankNote: row?.secondaryBankNote || "",
    transferDeadlineDays: row?.transferDeadlineDays ?? 7,
    transferFeeBearer: row?.transferFeeBearer || "お客様ご負担",
    transferNameRule:
      row?.transferNameRule ||
      "ご注文者様のお名前（フルネーム）でお振込みください。法人名義や別名義でお振込みの場合は、事前にメールにてご連絡ください。",
    enableCod: row?.enableCod ?? true,
    codCarrierPreset: row?.codCarrierPreset || "yamato",
    codTier1MaxJpy: row?.codTier1MaxJpy ?? 9999,
    codTier1FeeJpy: row?.codTier1FeeJpy ?? 330,
    codTier2MaxJpy: row?.codTier2MaxJpy ?? 29999,
    codTier2FeeJpy: row?.codTier2FeeJpy ?? 440,
    codTier3MaxJpy: row?.codTier3MaxJpy ?? 99999,
    codTier3FeeJpy: row?.codTier3FeeJpy ?? 660,
    codTier4MaxJpy: row?.codTier4MaxJpy ?? 300000,
    codTier4FeeJpy: row?.codTier4FeeJpy ?? 1100,
    codFreeThresholdJpy: row?.codFreeThresholdJpy ?? 0,
    codCardAccepted: row?.codCardAccepted ?? true,
    codNote:
      row?.codNote ||
      "商品お受け取り時に配送ドライバーへ商品代金＋代引き手数料をお支払いください。長期不在・受取辞退の場合は往復送料および手数料をご請求させていただく場合がございます。",
    enableB2bInvoiceGuide: Boolean(row?.enableB2bInvoiceGuide),
    b2bInvoiceNote:
      row?.b2bInvoiceNote ||
      "法人・官公庁・学校様向けの請求書払い（月末締め翌月末払い）に対応しております。ご希望の場合はお問い合わせフォームよりご連絡ください。",
    supportEmail: row?.supportEmail || "",
    bilingualMode: Boolean(row?.bilingualMode),
  };
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const [config, planState] = await Promise.all([
    db.paymentGuideConfig.findUnique({ where: { shop } }),
    getActivePlan(admin, shop),
  ]);

  let defaultEmail = "";
  if (!config?.supportEmail) {
    try {
      const shopRes = await admin.graphql(`#graphql
        query GetShopEmail { shop { email } }
      `);
      const shopJson = await shopRes.json();
      defaultEmail = shopJson?.data?.shop?.email || "";
    } catch {
      // ignore
    }
  }

  const data = toData(config);
  if (!data.supportEmail && defaultEmail) data.supportEmail = defaultEmail;

  return jsonResponse(
    {
      shop,
      data,
      paymentGuidePageId: config?.paymentGuidePageId || "",
      currentPlan: PLANS[planState.planKey],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") || "save");
  const planState = await getActivePlan(admin, shop);
  const currentPlan = PLANS[planState.planKey];
  const existing = await db.paymentGuideConfig.findUnique({ where: { shop } });

  const num = (k: string, def: number) => {
    const v = Number(form.get(k));
    return Number.isFinite(v) && v >= 0 ? Math.round(v) : def;
  };

  const payload = {
    enableBankTransfer: form.get("enableBankTransfer") === "on",
    bankName: String(form.get("bankName") || "").trim(),
    branchName: String(form.get("branchName") || "").trim(),
    accountType: String(form.get("accountType") || "普通").trim(),
    accountNumber: String(form.get("accountNumber") || "").trim(),
    accountHolderKana: String(form.get("accountHolderKana") || "").trim(),
    secondaryBankNote: currentPlan.allowB2bAndSecondaryBank
      ? String(form.get("secondaryBankNote") || "").trim()
      : "",
    transferDeadlineDays: num("transferDeadlineDays", 7),
    transferFeeBearer: String(form.get("transferFeeBearer") || "お客様ご負担").trim(),
    transferNameRule: String(form.get("transferNameRule") || "").trim(),
    enableCod: form.get("enableCod") === "on",
    codCarrierPreset: String(form.get("codCarrierPreset") || "yamato"),
    codTier1MaxJpy: num("codTier1MaxJpy", 9999),
    codTier1FeeJpy: num("codTier1FeeJpy", 330),
    codTier2MaxJpy: num("codTier2MaxJpy", 29999),
    codTier2FeeJpy: num("codTier2FeeJpy", 440),
    codTier3MaxJpy: num("codTier3MaxJpy", 99999),
    codTier3FeeJpy: num("codTier3FeeJpy", 660),
    codTier4MaxJpy: num("codTier4MaxJpy", 300000),
    codTier4FeeJpy: num("codTier4FeeJpy", 1100),
    codFreeThresholdJpy: num("codFreeThresholdJpy", 0),
    codCardAccepted: form.get("codCardAccepted") === "on",
    codNote: String(form.get("codNote") || "").trim(),
    enableB2bInvoiceGuide:
      currentPlan.allowB2bAndSecondaryBank && form.get("enableB2bInvoiceGuide") === "on",
    b2bInvoiceNote: String(form.get("b2bInvoiceNote") || "").trim(),
    supportEmail: String(form.get("supportEmail") || "").trim(),
    bilingualMode: currentPlan.allowBilingual && form.get("bilingualMode") === "on",
  };

  const saved = await db.paymentGuideConfig.upsert({
    where: { shop },
    update: payload,
    create: { shop, ...payload },
  });

  if (intent === "publish_guide") {
    const html = renderPaymentGuideHtml(toData(saved));
    const pub = await publishPaymentGuidePage(
      admin,
      shop,
      html,
      existing?.paymentGuidePageId || "",
    );
    if (!pub.ok) {
      return Response.json({
        ok: false,
        message: `設定は保存しましたが、Shopifyページ公開に失敗しました: ${pub.error}`,
      });
    }
    return Response.json({
      ok: true,
      publishedUrl: pub.storefrontUrl,
      message:
        pub.actionType === "CREATED"
          ? `Shopifyストアに「銀行振込・代引きガイド」(/pages/${pub.handle}) を新規公開しました！`
          : `Shopifyストアの「銀行振込・代引きガイド」(/pages/${pub.handle}) を更新しました！`,
    });
  }

  return Response.json({ ok: true, message: "銀行振込・代金引換ガイド設定を保存しました。" });
};

export default function AppIndex() {
  const { shop, data, paymentGuidePageId, currentPlan } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>() as any;
  const nav = useNavigation();
  const isBusy = nav.state !== "idle";

  const [state, setState] = useState<PaymentGuideData>(data);
  const [simAmount, setSimAmount] = useState<number>(15000);

  const readiness = calculateReadinessScore(state);
  const simResult = calculateCodFee(simAmount, state);
  const previewHtml = renderPaymentGuideHtml(state);

  const applyCarrier = (key: string) => {
    const preset = COD_CARRIER_PRESETS.find((c) => c.key === key);
    if (!preset) return;
    setState((prev) => ({
      ...prev,
      codCarrierPreset: key,
      ...preset.tiers,
      codCardAccepted: preset.codCardAccepted,
    }));
  };

  return (
    <s-page heading="JP Bank & COD Guide（銀行振込・代引きガイド＆手数料表）">
      <s-stack direction="block" gap="large">
        {actionData?.message && (
          <s-banner
            tone={actionData.ok ? "success" : "critical"}
            heading={actionData.ok ? "完了しました" : "エラー"}
          >
            <s-text>{actionData.message}</s-text>
            {actionData.publishedUrl && (
              <div style={{ marginTop: 8 }}>
                <a href={actionData.publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 600, color: "#005bd3" }}>
                  公開ページを確認する → {actionData.publishedUrl}
                </a>
              </div>
            )}
          </s-banner>
        )}

        <s-section heading={`公開準備スコア：${readiness.score}%（${readiness.passedCount}/${readiness.totalChecks}項目）`}>
          <s-stack direction="inline" gap="base">
            <s-badge tone={readiness.score === 100 ? "success" : "warning"}>
              {readiness.score === 100 ? "公開準備完了" : `未入力 ${readiness.missingItems.length}件`}
            </s-badge>
            <s-badge tone="info">現在プラン: {currentPlan.jpName}</s-badge>
            {paymentGuidePageId && <s-badge tone="success">公開済み (/pages/payment-bank-cod-guide)</s-badge>}
          </s-stack>
        </s-section>

        <Form method="post">
          <input type="hidden" name="codCarrierPreset" value={state.codCarrierPreset} />

          <s-section heading="1. 銀行振込（前払い）口座設定">
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
              <input
                type="checkbox"
                name="enableBankTransfer"
                checked={state.enableBankTransfer}
                onChange={(e) => setState({ ...state, enableBankTransfer: e.target.checked })}
              />
              銀行振込（前払い）セクションを表示する
            </label>

            <div style={gridStyle}>
              <div>
                <label style={labelStyle}>金融機関名 *</label>
                <input name="bankName" value={state.bankName} onChange={(e) => setState({ ...state, bankName: e.target.value })} placeholder="例：GMOあおぞらネット銀行 / 三菱UFJ銀行" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>支店名（支店番号）*</label>
                <input name="branchName" value={state.branchName} onChange={(e) => setState({ ...state, branchName: e.target.value })} placeholder="例：法人第二営業部（102）" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>口座種別</label>
                <select name="accountType" value={state.accountType} onChange={(e) => setState({ ...state, accountType: e.target.value })} style={inputStyle}>
                  <option value="普通">普通</option>
                  <option value="当座">当座</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>口座番号 *</label>
                <input name="accountNumber" value={state.accountNumber} onChange={(e) => setState({ ...state, accountNumber: e.target.value })} placeholder="例：1234567" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>口座名義（全角カナ）*</label>
                <input name="accountHolderKana" value={state.accountHolderKana} onChange={(e) => setState({ ...state, accountHolderKana: e.target.value })} placeholder="例：カ）フウリンカザン" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>お振込期限（日数）</label>
                <input type="number" name="transferDeadlineDays" value={state.transferDeadlineDays} onChange={(e) => setState({ ...state, transferDeadlineDays: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>振込手数料の負担</label>
                <input name="transferFeeBearer" value={state.transferFeeBearer} onChange={(e) => setState({ ...state, transferFeeBearer: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>お問い合わせメールアドレス *</label>
                <input name="supportEmail" type="email" value={state.supportEmail} onChange={(e) => setState({ ...state, supportEmail: e.target.value })} placeholder="support@example.jp" style={inputStyle} />
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label style={labelStyle}>振込名義ルール・注意事項</label>
              <textarea name="transferNameRule" rows={2} value={state.transferNameRule} onChange={(e) => setState({ ...state, transferNameRule: e.target.value })} style={inputStyle} />
            </div>

            <div style={{ marginTop: 12 }}>
              <label style={labelStyle}>
                第2口座・ゆうちょ記号番号などの補足（Starter / Business）
              </label>
              <input
                name="secondaryBankNote"
                value={state.secondaryBankNote}
                disabled={!currentPlan.allowB2bAndSecondaryBank}
                onChange={(e) => setState({ ...state, secondaryBankNote: e.target.value })}
                placeholder="例：ゆうちょ銀行 記号14100 番号XXXXXXX（Starter以上で解放）"
                style={inputStyle}
              />
            </div>
          </s-section>

          <s-section heading="2. 代金引換（代引き）配送業者プリセット＆手数料設定">
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
              <input
                type="checkbox"
                name="enableCod"
                checked={state.enableCod}
                onChange={(e) => setState({ ...state, enableCod: e.target.checked })}
              />
              代金引換（代引き）手数料表を表示する
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginBottom: 16 }}>
              {COD_CARRIER_PRESETS.map((c) => {
                const active = state.codCarrierPreset === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => applyCarrier(c.key)}
                    style={{
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: 10,
                      border: active ? "2px solid #0f766e" : "1px solid #d1d5db",
                      background: active ? "#f0fdfa" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: active ? "#0f766e" : "#6b7280" }}>{c.badge}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{c.label}</div>
                  </button>
                );
              })}
            </div>

            <div style={gridStyle}>
              <div>
                <label style={labelStyle}>区分1 上限（円）</label>
                <input type="number" name="codTier1MaxJpy" value={state.codTier1MaxJpy} onChange={(e) => setState({ ...state, codTier1MaxJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分1 手数料（税込・円）</label>
                <input type="number" name="codTier1FeeJpy" value={state.codTier1FeeJpy} onChange={(e) => setState({ ...state, codTier1FeeJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分2 上限（円）</label>
                <input type="number" name="codTier2MaxJpy" value={state.codTier2MaxJpy} onChange={(e) => setState({ ...state, codTier2MaxJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分2 手数料（税込・円）</label>
                <input type="number" name="codTier2FeeJpy" value={state.codTier2FeeJpy} onChange={(e) => setState({ ...state, codTier2FeeJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分3 上限（円）</label>
                <input type="number" name="codTier3MaxJpy" value={state.codTier3MaxJpy} onChange={(e) => setState({ ...state, codTier3MaxJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分3 手数料（税込・円）</label>
                <input type="number" name="codTier3FeeJpy" value={state.codTier3FeeJpy} onChange={(e) => setState({ ...state, codTier3FeeJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分4 上限（円）</label>
                <input type="number" name="codTier4MaxJpy" value={state.codTier4MaxJpy} onChange={(e) => setState({ ...state, codTier4MaxJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>区分4 手数料（税込・円）</label>
                <input type="number" name="codTier4FeeJpy" value={state.codTier4FeeJpy} onChange={(e) => setState({ ...state, codTier4FeeJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>代引き手数料 無料しきい値（0で無効）</label>
                <input type="number" name="codFreeThresholdJpy" value={state.codFreeThresholdJpy} onChange={(e) => setState({ ...state, codFreeThresholdJpy: Number(e.target.value) })} style={inputStyle} />
              </div>
            </div>

            <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 16 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input type="checkbox" name="codCardAccepted" checked={state.codCardAccepted} onChange={(e) => setState({ ...state, codCardAccepted: e.target.checked })} />
                玄関先クレジットカード・電子マネー払い対応
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input type="checkbox" name="enableB2bInvoiceGuide" checked={state.enableB2bInvoiceGuide} disabled={!currentPlan.allowB2bAndSecondaryBank} onChange={(e) => setState({ ...state, enableB2bInvoiceGuide: e.target.checked })} />
                法人・官公庁向け 請求書払いガイド表示（Starter以上）
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input type="checkbox" name="bilingualMode" checked={state.bilingualMode} disabled={!currentPlan.allowBilingual} onChange={(e) => setState({ ...state, bilingualMode: e.target.checked })} />
                日英バイリンガル見出し（Business）
              </label>
            </div>

            <div style={{ marginTop: 12 }}>
              <label style={labelStyle}>代引き注意事項（受取辞退・長期不在ポリシー等）</label>
              <textarea name="codNote" rows={2} value={state.codNote} onChange={(e) => setState({ ...state, codNote: e.target.value })} style={inputStyle} />
            </div>

            <div style={{ marginTop: 12 }}>
              <label style={labelStyle}>法人請求書払い（掛売）案内文言</label>
              <textarea name="b2bInvoiceNote" rows={2} value={state.b2bInvoiceNote} onChange={(e) => setState({ ...state, b2bInvoiceNote: e.target.value })} style={inputStyle} />
            </div>

            {/* Interactive COD Fee Simulator */}
            <div style={{ marginTop: 16, padding: 14, background: "#f0fdfa", borderRadius: 10, border: "1px solid #99f6e4" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0f766e", marginBottom: 8 }}>
                代引き手数料シミュレーター（注文金額テスト）
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <input type="number" value={simAmount} onChange={(e) => setSimAmount(Number(e.target.value))} style={{ ...inputStyle, width: 160 }} />
                <span style={{ fontSize: 14, fontWeight: 700 }}>
                  → 手数料：¥{simResult.feeJpy.toLocaleString("ja-JP")}（{simResult.reason}）
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
              <button type="submit" name="intent" value="publish_guide" disabled={isBusy} style={{ background: "#008060", color: "#fff", border: "none", borderRadius: 8, padding: "11px 20px", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                {isBusy ? "処理中..." : "保存して Shopify に /pages/payment-bank-cod-guide を公開"}
              </button>
              <button type="submit" name="intent" value="save" disabled={isBusy} style={{ background: "#fff", color: "#111827", border: "1px solid #d1d5db", borderRadius: 8, padding: "11px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                下書き保存のみ
              </button>
            </div>
          </s-section>
        </Form>

        <s-section heading="3. 公開ページ リアルタイムプレビュー（/pages/payment-bank-cod-guide）">
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: 20 }} dangerouslySetInnerHTML={{ __html: previewHtml }} />
          <div style={{ marginTop: 10, fontSize: 13, color: "#4b5563" }}>
            公開後はテーマエディタから「JP 銀行振込・代引き案内バッジ」ブロックを商品ページやカートページに配置してください（ストア：{shop}）。
          </div>
        </s-section>
      </s-stack>
    </s-page>
  );
}

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: 14,
};
const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  fontSize: 13,
  boxSizing: "border-box",
};
const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 4,
};
