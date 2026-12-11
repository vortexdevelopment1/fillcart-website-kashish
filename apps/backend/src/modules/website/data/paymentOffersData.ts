/**
 * Payment Offers Seed Data
 * Real partner card and wallet offers seeded into customer.offers.
 */

export const bankOffers = [
  {
    id: "bank-1",
    name: "HDFC Bank Credit Card",
    headline: "10% instant discount",
    code: "BANK10",
    minOrder: 500,
    details: ["Min. order ₹500", "Max. discount ₹150 per order"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
  {
    id: "bank-2",
    name: "ICICI Bank Cards",
    headline: "Flat ₹100 off",
    code: "BANK20",
    minOrder: 799,
    details: ["Min. order ₹799", "Valid once per card every week"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
  {
    id: "bank-3",
    name: "SBI & Axis Bank Cards",
    headline: "Up to ₹120 off",
    code: "BANK30",
    minOrder: 600,
    details: ["Min. order ₹600", "Max. discount ₹120 on grocery orders"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
];

export const walletOffers = [
  {
    id: "wallet-1",
    name: "Paytm Wallet & UPI",
    headline: "Up to ₹100 cashback",
    code: "CASH100",
    minOrder: 499,
    details: ["Min. order ₹499", "Cashback credited within 24 hours"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
  {
    id: "wallet-2",
    name: "PhonePe UPI",
    headline: "Flat ₹50 cashback",
    code: "CASH200",
    minOrder: 399,
    details: ["Min. order ₹399", "Instant cashback to linked UPI wallet"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
  {
    id: "wallet-3",
    name: "Amazon Pay Wallet",
    headline: "₹75 assured cashback",
    code: "CASH300",
    minOrder: 599,
    details: ["Min. order ₹599", "Cashback credited within 24 hours"],
    validUntil: "2027-03-31T23:59:59.000Z",
    termsUrl: "/terms",
  },
];
