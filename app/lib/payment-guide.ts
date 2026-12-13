export interface PaymentGuideData {
  enableBankTransfer: boolean;
  bankName: string;
  branchName: string;
  accountType: string;
  accountNumber: string;
  accountHolderKana: string;
  secondaryBankNote: string;
  transferDeadlineDays: number;
  transferFeeBearer: string;
  transferNameRule: string;
  enableCod: boolean;
  codCarrierPreset: string;
  codTier1MaxJpy: number;
  codTier1FeeJpy: number;
  codTier2MaxJpy: number;
  codTier2FeeJpy: number;
  codTier3MaxJpy: number;
  codTier3FeeJpy: number;
  codTier4MaxJpy: number;
  codTier4FeeJpy: number;
  codFreeThresholdJpy: number;
  codCardAccepted: boolean;
  codNote: string;
  enableB2bInvoiceGuide: boolean;
  b2bInvoiceNote: string;
  supportEmail: string;
  bilingualMode: boolean;
}

export interface CodCarrierPreset {
  key: string;
  label: string;
  badge: string;
  tiers: {
    codTier1MaxJpy: number;
    codTier1FeeJpy: number;
    codTier2MaxJpy: number;
    codTier2FeeJpy: number;
    codTier3MaxJpy: number;
    codTier3FeeJpy: number;
    codTier4MaxJpy: number;
    codTier4FeeJpy: number;
  };
  codCardAccepted: boolean;
}

export const COD_CARRIER_PRESETS: CodCarrierPreset[] = [
  {
    key: "yamato",
    label: "ヤマト運輸 宅急便コレクト（標準）",
    badge: "一番人気",
    tiers: {
      codTier1MaxJpy: 9999,
      codTier1FeeJpy: 330,
      codTier2MaxJpy: 29999,
      codTier2FeeJpy: 440,
      codTier3MaxJpy: 99999,
      codTier3FeeJpy: 660,
      codTier4MaxJpy: 300000,
      codTier4FeeJpy: 1100,
    },
    codCardAccepted: true,
  },
  {
    key: "sagawa",
    label: "佐川急便 e-コレクト（現金・カード）",
    badge: "法人・大型",
    tiers: {
      codTier1MaxJpy: 10000,
      codTier1FeeJpy: 330,
      codTier2MaxJpy: 30000,
      codTier2FeeJpy: 440,
      codTier3MaxJpy: 100000,
      codTier3FeeJpy: 660,
      codTier4MaxJpy: 300000,
      codTier4FeeJpy: 1100,
    },
    codCardAccepted: true,
  },
  {
    key: "japanpost",
    label: "日本郵便 ゆうパック代金引換",
    badge: "一律・低コスト",
    tiers: {
      codTier1MaxJpy: 10000,
      codTier1FeeJpy: 290,
      codTier2MaxJpy: 30000,
      codTier2FeeJpy: 290,
      codTier3MaxJpy: 100000,
      codTier3FeeJpy: 493,
      codTier4MaxJpy: 300000,
      codTier4FeeJpy: 707,
    },
    codCardAccepted: false,
  },
];

function esc(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function yen(n: number): string {
  return `¥${Number(n || 0).toLocaleString("ja-JP")}`;
}

export function calculateCodFee(orderAmountJpy: number, data: PaymentGuideData): {
  feeJpy: number;
  eligible: boolean;
  reason: string;
} {
  const amt = Math.max(0, Number(orderAmountJpy || 0));
  if (!data.enableCod) {
    return { feeJpy: 0, eligible: false, reason: "代金引換は無効に設定されています。" };
  }
  if (data.codFreeThresholdJpy > 0 && amt >= data.codFreeThresholdJpy) {
    return {
      feeJpy: 0,
      eligible: true,
      reason: `${yen(data.codFreeThresholdJpy)}以上のご注文のため代引き手数料無料`,
    };
  }
  if (amt <= data.codTier1MaxJpy) {
    return { feeJpy: data.codTier1FeeJpy, eligible: true, reason: `${yen(data.codTier1MaxJpy)}以下の標準区分` };
  }
  if (amt <= data.codTier2MaxJpy) {
    return { feeJpy: data.codTier2FeeJpy, eligible: true, reason: `${yen(data.codTier2MaxJpy)}以下の区分` };
  }
  if (amt <= data.codTier3MaxJpy) {
    return { feeJpy: data.codTier3FeeJpy, eligible: true, reason: `${yen(data.codTier3MaxJpy)}以下の区分` };
  }
  if (amt <= data.codTier4MaxJpy) {
    return { feeJpy: data.codTier4FeeJpy, eligible: true, reason: `${yen(data.codTier4MaxJpy)}以下の区分` };
  }
  return {
    feeJpy: 0,
    eligible: false,
    reason: `上限金額（${yen(data.codTier4MaxJpy)}）を超えるため銀行振込またはクレジットカードをご利用ください。`,
  };
}

export function calculateReadinessScore(data: PaymentGuideData): {
  score: number;
  passedCount: number;
  totalChecks: number;
  missingItems: string[];
} {
  const checks: { label: string; ok: boolean }[] = [
    { label: "銀行振込または代金引換のいずれかを有効化", ok: data.enableBankTransfer || data.enableCod },
    { label: "振込先銀行名", ok: !data.enableBankTransfer || Boolean(data.bankName.trim()) },
    { label: "支店名・口座種別・口座番号", ok: !data.enableBankTransfer || Boolean(data.branchName.trim() && data.accountNumber.trim()) },
    { label: "口座名義（カナ）", ok: !data.enableBankTransfer || Boolean(data.accountHolderKana.trim()) },
    { label: "代引き手数料テーブル設定", ok: !data.enableCod || data.codTier1FeeJpy > 0 },
    { label: "お問い合わせメールアドレス", ok: Boolean(data.supportEmail.trim()) },
  ];

  const missingItems = checks.filter((c) => !c.ok).map((c) => c.label);
  const passedCount = checks.length - missingItems.length;
  const score = Math.round((passedCount / checks.length) * 100);
  return { score, passedCount, totalChecks: checks.length, missingItems };
}

export function renderPaymentGuideHtml(data: PaymentGuideData): string {
  const carrier =
    COD_CARRIER_PRESETS.find((c) => c.key === data.codCarrierPreset) || COD_CARRIER_PRESETS[0];

  const bankSection = data.enableBankTransfer
    ? `
    <section style="margin-bottom:28px;border:1px solid #d1d5db;border-radius:10px;overflow:hidden;">
      <div style="background:#1b365d;color:#ffffff;padding:12px 16px;font-weight:700;font-size:15px;">
        1. 銀行振込（前払い）のご案内${data.bilingualMode ? " / Bank Transfer (Prepayment)" : ""}
      </div>
      <div style="padding:16px;background:#ffffff;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tbody>
            <tr>
              <th style="width:32%;text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">金融機関名</th>
              <td style="padding:10px;border:1px solid #e5e7eb;font-weight:600;">${esc(data.bankName || "（未設定）")}</td>
            </tr>
            <tr>
              <th style="text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">支店名</th>
              <td style="padding:10px;border:1px solid #e5e7eb;">${esc(data.branchName || "（未設定）")}</td>
            </tr>
            <tr>
              <th style="text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">口座種別・番号</th>
              <td style="padding:10px;border:1px solid #e5e7eb;font-weight:600;">${esc(data.accountType)} ${esc(data.accountNumber || "（未設定）")}</td>
            </tr>
            <tr>
              <th style="text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">口座名義（カナ）</th>
              <td style="padding:10px;border:1px solid #e5e7eb;">${esc(data.accountHolderKana || "（未設定）")}</td>
            </tr>
            <tr>
              <th style="text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">お振込期限</th>
              <td style="padding:10px;border:1px solid #e5e7eb;">ご注文確定日より <strong>${Number(data.transferDeadlineDays || 7)}日以内</strong>（期限超過時は自動キャンセルとなります）</td>
            </tr>
            <tr>
              <th style="text-align:left;padding:10px;background:#f8fafc;border:1px solid #e5e7eb;">振込手数料</th>
              <td style="padding:10px;border:1px solid #e5e7eb;">${esc(data.transferFeeBearer)}</td>
            </tr>
          </tbody>
        </table>
        <p style="margin:12px 0 0;font-size:13px;color:#374151;line-height:1.7;">
          ※ ${esc(data.transferNameRule)}
        </p>
        ${
          data.secondaryBankNote.trim()
            ? `<div style="margin-top:10px;padding:10px 12px;background:#f8fafc;border-radius:6px;font-size:13px;color:#374151;"><strong>その他の振込先・備考：</strong>${esc(data.secondaryBankNote)}</div>`
            : ""
        }
      </div>
    </section>`
    : "";

  const codSection = data.enableCod
    ? `
    <section style="margin-bottom:28px;border:1px solid #d1d5db;border-radius:10px;overflow:hidden;">
      <div style="background:#0f766e;color:#ffffff;padding:12px 16px;font-weight:700;font-size:15px;">
        2. 代金引換（代引き）手数料表 — ${esc(carrier.label)}${data.bilingualMode ? " / Cash on Delivery (COD)" : ""}
      </div>
      <div style="padding:16px;background:#ffffff;">
        ${
          data.codFreeThresholdJpy > 0
            ? `<div style="margin-bottom:12px;padding:10px 12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;font-size:13px;color:#065f46;font-weight:600;">★ ${yen(data.codFreeThresholdJpy)}（税込）以上のご注文で代引き手数料が無料になります。</div>`
            : ""
        }
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="background:#f8fafc;">
              <th style="text-align:left;padding:10px;border:1px solid #e5e7eb;">商品代金合計（税込）</th>
              <th style="text-align:right;padding:10px;border:1px solid #e5e7eb;">代引き手数料（税込）</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:10px;border:1px solid #e5e7eb;">〜 ${yen(data.codTier1MaxJpy)} まで</td>
              <td style="padding:10px;border:1px solid #e5e7eb;text-align:right;font-weight:700;">${yen(data.codTier1FeeJpy)}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #e5e7eb;">${yen(data.codTier1MaxJpy + 1)} 〜 ${yen(data.codTier2MaxJpy)} まで</td>
              <td style="padding:10px;border:1px solid #e5e7eb;text-align:right;font-weight:700;">${yen(data.codTier2FeeJpy)}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #e5e7eb;">${yen(data.codTier2MaxJpy + 1)} 〜 ${yen(data.codTier3MaxJpy)} まで</td>
              <td style="padding:10px;border:1px solid #e5e7eb;text-align:right;font-weight:700;">${yen(data.codTier3FeeJpy)}</td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #e5e7eb;">${yen(data.codTier3MaxJpy + 1)} 〜 ${yen(data.codTier4MaxJpy)} まで</td>
              <td style="padding:10px;border:1px solid #e5e7eb;text-align:right;font-weight:700;">${yen(data.codTier4FeeJpy)}</td>
            </tr>
          </tbody>
        </table>
        <p style="margin:12px 0 0;font-size:13px;color:#374151;line-height:1.7;">
          <strong>決済手段：</strong>${data.codCardAccepted ? "現金・クレジットカード・電子マネー対応" : "現金のみ対応"}<br />
          ※ ${esc(data.codNote)}
        </p>
      </div>
    </section>`
    : "";

  const b2bSection = data.enableB2bInvoiceGuide
    ? `
    <section style="margin-bottom:24px;border:1px solid #d1d5db;border-radius:10px;overflow:hidden;">
      <div style="background:#374151;color:#ffffff;padding:12px 16px;font-weight:700;font-size:15px;">
        3. 法人・官公庁様向け 請求書払い（掛売）のご案内${data.bilingualMode ? " / Corporate Invoice Payment" : ""}
      </div>
      <div style="padding:16px;background:#ffffff;font-size:14px;color:#374151;line-height:1.75;">
        ${esc(data.b2bInvoiceNote)}
      </div>
    </section>`
    : "";

  return `
<div class="jp-bank-cod-guide" style="max-width:860px;margin:0 auto;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif;color:#111827;">
  <h1 style="font-size:24px;margin:0 0 10px;">銀行振込・代金引換のお支払いガイド</h1>
  <p style="font-size:14px;color:#4b5563;margin:0 0 22px;line-height:1.7;">
    当ストアでご利用いただける銀行振込口座および代金引換（代引き）手数料のご案内ページです。ご不明な点がございましたら ${esc(data.supportEmail || "お問い合わせ窓口")} までご連絡ください。
  </p>
  ${bankSection}
  ${codSection}
  ${b2bSection}
</div>`.trim();
}
