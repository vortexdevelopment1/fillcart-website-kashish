/**
 * Payment Configuration
 * Supported methods aligned with customer frontend CartPage.jsx & standard Indian payment rails
 */

export const PAYMENT_CONFIG = {
  // Available customer payment methods
  METHODS: [
    {
      id: "UPI",
      label: "UPI (Google Pay / PhonePe / Paytm / BHIM)",
      enabled: true,
      options: ["GPay", "PhonePe", "Paytm", "BHIM", "Any UPI App"],
    },
    {
      id: "CARD",
      label: "Credit or Debit Card",
      enabled: true,
      options: ["Visa", "Mastercard", "RuPay"],
    },
    {
      id: "NETBANKING",
      label: "Net Banking",
      enabled: true,
      options: [
        { code: "HDFC", name: "HDFC Bank" },
        { code: "ICICI", name: "ICICI Bank" },
        { code: "SBI", name: "State Bank of India" },
        { code: "AXIS", name: "Axis Bank" },
        { code: "KOTAK", name: "Kotak Mahindra Bank" },
        { code: "PNB", name: "Punjab National Bank" },
        { code: "BOB", name: "Bank of Baroda" },
        { code: "YES", name: "Yes Bank" },
      ],
    },
    {
      id: "WALLET",
      label: "Wallets",
      enabled: true,
      options: [
        { code: "PAYTM", name: "Paytm Wallet" },
        { code: "PHONEPE", name: "PhonePe Wallet" },
        { code: "AMAZONPAY", name: "Amazon Pay" },
        { code: "MOBIKWIK", name: "MobiKwik" },
      ],
    },
    {
      id: "COD",
      label: "Cash on Delivery (COD)",
      enabled: true,
      options: [],
    },
  ],

  // Dummy Payment Gateway Settings
  DUMMY_PROVIDER: {
    OTP: "123456",
    OTP_VALIDITY_MINUTES: 5,
    MAX_OTP_ATTEMPTS: 3,
    MAX_OTP_RESENDS: 3,
    // Test decline hooks (simulates payment failures in test & non-production environments)
    TEST_DECLINE_CARD_NUMBER: "4000000000000002",
    TEST_DECLINE_UPI_SUFFIX: "@fail",
  },
};
