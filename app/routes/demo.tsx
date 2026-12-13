import { renderPaymentGuideHtml, type PaymentGuideData } from "../lib/payment-guide";

const SAMPLE_DATA: PaymentGuideData = {
  enableBankTransfer: true,
  bankName: "GMOあおぞらネット銀行",
  branchName: "法人第二営業部（102）",
  accountType: "普通",
  accountNumber: "1234567",
  accountHolderKana: "カ）フウリンカザン（サンプル）",
  secondaryBankNote: "ゆうちょ銀行（記号 14100 / 番号 12345678）もご利用いただけます。",
  transferDeadlineDays: 7,
  transferFeeBearer: "お客様ご負担",
  transferNameRule: "ご注文者様のお名前（フルネーム）でお振込みください。",
  enableCod: true,
  codCarrierPreset: "yamato",
  codTier1MaxJpy: 9999,
  codTier1FeeJpy: 330,
  codTier2MaxJpy: 29999,
  codTier2FeeJpy: 440,
  codTier3MaxJpy: 99999,
  codTier3FeeJpy: 660,
  codTier4MaxJpy: 300000,
  codTier4FeeJpy: 1100,
  codFreeThresholdJpy: 15000,
  codCardAccepted: true,
  codNote: "商品お受け取り時に配送ドライバーへお支払いください。",
  enableB2bInvoiceGuide: true,
  b2bInvoiceNote: "法人・官公庁様向けの月末締め翌月末払い（請求書払い）に対応しております。",
  supportEmail: "support@example.jp",
  bilingualMode: true,
};

export default function DemoPage() {
  return (
    <main style={{ maxWidth: 920, margin: "36px auto", padding: "0 20px", fontFamily: "'Hiragino Kaku Gothic ProN', sans-serif" }}>
      <h1 style={{ fontSize: 26, marginBottom: 8 }}>JP Bank & COD Guide — ライブ出力サンプル</h1>
      <p style={{ color: "#4b5563", marginBottom: 24 }}>
        Shopifyオンラインストアへワンクリック公開される銀行振込・代引き手数料ガイドページ（日英併記例）です。
      </p>
      <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 20, background: "#fff" }} dangerouslySetInnerHTML={{ __html: renderPaymentGuideHtml(SAMPLE_DATA) }} />
    </main>
  );
}
