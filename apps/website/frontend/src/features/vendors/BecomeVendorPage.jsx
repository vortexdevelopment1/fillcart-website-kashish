import React, { useState } from "react";
import { Store, TrendingUp, ShieldCheck, Zap, ExternalLink } from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { PageHeader, Card, Input, Select, Button } from "../../components/common/ui/index.js";
import {
  PartnerApplicationModal,
  PartnerPhoneInput,
  PartnerSuccessView,
} from "../../components/common/PartnerApplicationModal.jsx";
import { contentService, getErrorMessage } from "../../services/contentService.js";

const VENDOR_APP_URL =
  import.meta.env.VITE_VENDOR_URL ||
  (import.meta.env.PROD ? "https://fillcarts-vendor.vercel.app" : "http://localhost:5174");

export default function BecomeVendorPage() {
  const [formData, setFormData] = useState({
    storeName: "",
    ownerName: "",
    phone: "",
    email: "",
    category: "",
    city: "",
    address: "",
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!/^\d{10}$/.test(formData.phone.trim())) {
      setErrorMessage("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);

    try {
      await contentService.submitVendorApplication({
        storeName: formData.storeName,
        ownerName: formData.ownerName,
        phone: `+91${formData.phone.trim()}`,
        email: formData.email,
        category: formData.category,
        city: formData.city,
        address: formData.address,
      });
      setLoading(false);
      setSubmitted(true);
    } catch (err) {
      setLoading(false);
      const msg = getErrorMessage(err, "Failed to submit vendor application. Please try again.");
      setErrorMessage(msg);
    }
  };

  return (
    <div className="bg-white min-h-screen text-[#101828] font-sans flex flex-col" style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}>
      <Navbar hideCategoryNav={true} />

      <main className="flex-1 max-w-[1216px] w-full mx-auto px-4 sm:px-6 xl:px-0 py-8 sm:py-12 space-y-12">
        {/* Header */}
        <PageHeader
          eyebrow="PARTNER WITH FILLCARTS"
          title="Become a Vendor Partner"
          subtitle="Expand your retail store with FillCarts. Reach thousands of local customers with instant 10-minute grocery delivery."
          breadcrumbs={[
            { label: "Partner" },
            { label: "Become a Vendor" },
          ]}
          action={
            <a
              href={VENDOR_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-[40px] px-5 rounded-full bg-[#101828] text-white font-bold text-[13px] hover:bg-[#111925] transition-colors shadow-xs"
            >
              <span>Go to Vendor App</span>
              <ExternalLink size={14} />
            </a>
          }
        />

        {/* 3-Column Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <Card className="space-y-2 bg-[#EDF7E8]/40 border-[#16803C]/20">
            <div className="w-10 h-10 rounded-full bg-[#EDF7E8] text-[#16803C] flex items-center justify-center mb-3">
              <TrendingUp size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Higher Sales Volume</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Boost daily orders with instant exposure to active buyers in your store’s delivery radius.
            </p>
          </Card>

          <Card className="space-y-2 bg-[#FFF4DA]/40 border-[#F5B800]/30">
            <div className="w-10 h-10 rounded-full bg-[#FFF4DA] text-[#936D00] flex items-center justify-center mb-3">
              <Zap size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Fast 10-Min Delivery</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Our dedicated rider fleet picks up from your counter and delivers straight to doorsteps.
            </p>
          </Card>

          <Card className="space-y-2 bg-[#EAF5F8]/40 border-[#0284C7]/20">
            <div className="w-10 h-10 rounded-full bg-[#EAF5F8] text-[#0284C7] flex items-center justify-center mb-3">
              <ShieldCheck size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Daily Payouts & Support</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Transparent payments directly to your bank account with dedicated vendor support 7 days a week.
            </p>
          </Card>
        </div>

        {/* Inline Form Container (720px readable column) */}
        <div className="max-w-[720px] mx-auto w-full">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="border-b-[0.8px] border-[#E7E8E5] pb-4">
              <div className="flex items-center gap-2 mb-1">
                <Store size={20} className="text-[#F5B800]" />
                <h2 className="text-lg sm:text-xl font-extrabold text-[#101828]">
                  Partner Store Registration
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#667085]">
                Fill out the form below and our onboarding team will verify your store within 24 hours.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold"
              >
                {errorMessage}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Store / Business Name"
                placeholder="e.g. Fresh Daily Supermarket"
                required
                value={formData.storeName}
                onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
              />
              <Input
                label="Owner / Contact Person"
                placeholder="e.g. Ramesh Kumar"
                required
                value={formData.ownerName}
                onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PartnerPhoneInput
                value={formData.phone}
                onChange={(phone) => setFormData({ ...formData, phone })}
              />
              <Input
                label="Email Address"
                placeholder="store@example.com"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Store Category"
                placeholder="Select store category"
                value={formData.category}
                onChange={(val) => setFormData({ ...formData, category: val })}
                options={[
                  { value: "grocery", label: "Grocery & Staples" },
                  { value: "dairy", label: "Dairy & Chilled Foods" },
                  { value: "fruits", label: "Fruits & Vegetables" },
                  { value: "meat", label: "Meat & Poultry" },
                  { value: "bakery", label: "Bakery & Snacks" },
                  { value: "stationery", label: "Stationery & Books" },
                  { value: "pharmacy", label: "Pharmacy & Wellness" },
                ]}
              />
              <Input
                label="City / Pincode"
                placeholder="e.g. Jaipur, 302020"
                required
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>

            <Input
              label="Complete Shop Address"
              placeholder="Shop number, market, road, nearby landmark"
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                fullWidth
                size={48}
                loading={loading}
              >
                Submit Vendor Application
              </Button>
            </div>

            <p className="text-[11px] text-[#667085] text-center">
              By submitting, you agree to FillCarts Vendor Terms & Conditions and Privacy Policy.
            </p>
          </form>
          </Card>
        </div>
      </main>

      {/* Blurred-backdrop Submission Success Popup */}
      <PartnerApplicationModal
        isOpen={submitted}
        onClose={() => setSubmitted(false)}
        icon={Store}
        title="Partner Store Registration"
        subtitle="Fill out the form below and our onboarding team will verify your store within 24 hours."
      >
        <PartnerSuccessView
          heading="Application Submitted!"
          description={
            <>
              Thank you for applying to partner with FillCarts. Our city store manager will call you at{" "}
              <strong className="text-[#101828]">+91 {formData.phone || "your number"}</strong> to complete documentation.
            </>
          }
          approvalChipText="Form submitted! Store review and approval typically takes 24–48 hours."
          portalUrl={VENDOR_APP_URL}
          portalLabel="Open Vendor Portal"
          resetLabel="Register Another Store"
          onReset={() => setSubmitted(false)}
        />
      </PartnerApplicationModal>

      <Footer />
    </div>
  );
}
