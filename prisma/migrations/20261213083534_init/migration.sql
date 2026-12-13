-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" DATETIME,
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" DATETIME
);

-- CreateTable
CREATE TABLE "PaymentGuideConfig" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "enableBankTransfer" BOOLEAN NOT NULL DEFAULT true,
    "bankName" TEXT NOT NULL DEFAULT '',
    "branchName" TEXT NOT NULL DEFAULT '',
    "accountType" TEXT NOT NULL DEFAULT '普通',
    "accountNumber" TEXT NOT NULL DEFAULT '',
    "accountHolderKana" TEXT NOT NULL DEFAULT '',
    "secondaryBankNote" TEXT NOT NULL DEFAULT '',
    "transferDeadlineDays" INTEGER NOT NULL DEFAULT 7,
    "transferFeeBearer" TEXT NOT NULL DEFAULT 'お客様ご負担',
    "transferNameRule" TEXT NOT NULL DEFAULT 'ご注文者様のお名前（フルネーム）でお振込みください。法人名義や別名義でお振込みの場合は、事前にメールにてご連絡ください。',
    "enableCod" BOOLEAN NOT NULL DEFAULT true,
    "codCarrierPreset" TEXT NOT NULL DEFAULT 'yamato',
    "codTier1MaxJpy" INTEGER NOT NULL DEFAULT 9999,
    "codTier1FeeJpy" INTEGER NOT NULL DEFAULT 330,
    "codTier2MaxJpy" INTEGER NOT NULL DEFAULT 29999,
    "codTier2FeeJpy" INTEGER NOT NULL DEFAULT 440,
    "codTier3MaxJpy" INTEGER NOT NULL DEFAULT 99999,
    "codTier3FeeJpy" INTEGER NOT NULL DEFAULT 660,
    "codTier4MaxJpy" INTEGER NOT NULL DEFAULT 300000,
    "codTier4FeeJpy" INTEGER NOT NULL DEFAULT 1100,
    "codFreeThresholdJpy" INTEGER NOT NULL DEFAULT 0,
    "codCardAccepted" BOOLEAN NOT NULL DEFAULT true,
    "codNote" TEXT NOT NULL DEFAULT '商品お受け取り時に配送ドライバーへ商品代金＋代引き手数料をお支払いください。長期不在・受取辞退の場合は往復送料および手数料をご請求させていただく場合がございます。',
    "enableB2bInvoiceGuide" BOOLEAN NOT NULL DEFAULT false,
    "b2bInvoiceNote" TEXT NOT NULL DEFAULT '法人・官公庁・学校様向けの請求書払い（月末締め翌月末払い）に対応しております。ご希望の場合はお問い合わせフォームよりご連絡ください。',
    "supportEmail" TEXT NOT NULL DEFAULT '',
    "bilingualMode" BOOLEAN NOT NULL DEFAULT false,
    "paymentGuidePageId" TEXT NOT NULL DEFAULT '',
    "codFaqPageId" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GuidePublishLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "pageType" TEXT NOT NULL,
    "pageHandle" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ShopPlan" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "planKey" TEXT NOT NULL DEFAULT 'free',
    "subscriptionName" TEXT,
    "chargeId" TEXT,
    "updatedAt" DATETIME NOT NULL
);
