import React, { useState } from "react";
import { Bike, DollarSign, Clock, Shield, ExternalLink } from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { PageHeader, Card, Input, Select, Button } from "../../components/common/ui/index.js";
import {
  PartnerApplicationModal,
  PartnerPhoneInput,
  PartnerSuccessView,
} from "../../components/common/PartnerApplicationModal.jsx";
import { contentService, getErrorMessage } from "../../services/contentService.js";

const RIDER_APP_URL =
  import.meta.env.VITE_RIDER_URL ||
  (import.meta.env.PROD ? "https://fillcarts-rider.vercel.app" : "http://localhost:5175");

export default function BecomeRiderPage() {
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    vehicleType: "bike",
    city: "",
    hasLicense: "yes",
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
      await contentService.submitRiderApplication({
        fullName: formData.fullName,
        phone: `+91${formData.phone.trim()}`,
        email: formData.email,
        city: formData.city,
        vehicleType: formData.vehicleType,
        hasLicense: formData.hasLicense,
      });
      setLoading(false);
      setSubmitted(true);
    } catch (err) {
      setLoading(false);
      const msg = getErrorMessage(err, "Failed to submit rider application. Please try again.");
      setErrorMessage(msg);
    }
  };

  return (
    <div className="bg-white min-h-screen text-[#101828] font-sans flex flex-col" style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}>
      <Navbar hideCategoryNav={true} />

      <main className="flex-1 max-w-[1216px] w-full mx-auto px-4 sm:px-6 xl:px-0 py-8 sm:py-12 space-y-12">
        {/* Header */}
        <PageHeader
          eyebrow="RIDE WITH FILLCARTS"
          title="Become a Delivery Partner"
          subtitle="Earn on your own schedule. Join FillCarts fast-growing rider community and earn weekly payouts with attractive incentives."
          breadcrumbs={[
            { label: "Partner" },
            { label: "Become a Rider" },
          ]}
          action={
            <a
              href={RIDER_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-[40px] px-5 rounded-full bg-[#101828] text-white font-bold text-[13px] hover:bg-[#111925] transition-colors shadow-xs"
            >
              <span>Go to Rider App</span>
              <ExternalLink size={14} />
            </a>
          }
        />

        {/* 3-Column Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <Card className="space-y-2 bg-[#FFF4DA]/40 border-[#F5B800]/30">
            <div className="w-10 h-10 rounded-full bg-[#FFF4DA] text-[#936D00] flex items-center justify-center mb-3">
              <DollarSign size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Competitive Weekly Pay</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Earn per order plus bonus surge incentives during peak hours and rainy days directly into your account.
            </p>
          </Card>

          <Card className="space-y-2 bg-[#EDF7E8]/40 border-[#16803C]/20">
            <div className="w-10 h-10 rounded-full bg-[#EDF7E8] text-[#16803C] flex items-center justify-center mb-3">
              <Clock size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Flexible Working Hours</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Choose your own shifts — full-time, part-time, or weekend only. You are in complete control of your time.
            </p>
          </Card>

          <Card className="space-y-2 bg-[#EAF5F8]/40 border-[#0284C7]/20">
            <div className="w-10 h-10 rounded-full bg-[#EAF5F8] text-[#0284C7] flex items-center justify-center mb-3">
              <Shield size={20} />
            </div>
            <h3 className="font-extrabold text-[15px] text-[#101828]">Insurance & Safety Gear</h3>
            <p className="text-[12px] sm:text-[13px] text-[#667085] leading-relaxed">
              Free accidental medical insurance cover and FillCarts branded gear provided upon onboarding.
            </p>
          </Card>
        </div>

        {/* Inline Form Container (720px readable column) */}
        <div className="max-w-[720px] mx-auto w-full">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="border-b-[0.8px] border-[#E7E8E5] pb-4">
              <div className="flex items-center gap-2 mb-1">
                <Bike size={20} className="text-[#F5B800]" />
                <h2 className="text-lg sm:text-xl font-extrabold text-[#101828]">
                  Rider Partner Application
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#667085]">
                Quick registration. Start delivering orders and earning within 48 hours.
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
                label="Full Name (as per Aadhaar)"
                placeholder="e.g. Amit Sharma"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              />
              <PartnerPhoneInput
                value={formData.phone}
                onChange={(phone) => setFormData({ ...formData, phone })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                placeholder="amit@example.com"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
              <Input
                label="City of Preference"
                placeholder="e.g. Jaipur"
                required
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Vehicle Available"
                placeholder="Choose your vehicle"
                value={formData.vehicleType}
                onChange={(val) => setFormData({ ...formData, vehicleType: val })}
                options={[
                  { value: "bike", label: "Motorcycle / Bike" },
                  { value: "scooter", label: "Scooter / Scooty" },
                  { value: "ev", label: "Electric Vehicle (EV)" },
                  { value: "bicycle", label: "Bicycle / Cycle" },
                ]}
              />
              <Select
                label="Valid Driving License?"
                placeholder="Select"
                value={formData.hasLicense}
                onChange={(val) => setFormData({ ...formData, hasLicense: val })}
                options={[
                  { value: "yes", label: "Yes, I have a valid DL" },
                  { value: "learning", label: "Learning License" },
                  { value: "no", label: "No (Bicycle only)" },
                ]}
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                fullWidth
                size={48}
                loading={loading}
              >
                Submit Rider Application
              </Button>
            </div>

            <p className="text-[11px] text-[#667085] text-center">
              By submitting, you agree to FillCarts Delivery Partner Terms & Privacy Policy.
            </p>
          </form>
          </Card>
        </div>
      </main>

      {/* Blurred-backdrop Submission Success Popup */}
      <PartnerApplicationModal
        isOpen={submitted}
        onClose={() => setSubmitted(false)}
        icon={Bike}
        title="Rider Partner Application"
        subtitle="Quick registration. Start delivering orders and earning within 48 hours."
      >
        <PartnerSuccessView
          heading="Application Received!"
          description={
            <>
              Congratulations! Your application has been logged. Our dispatch team will reach out at{" "}
              <strong className="text-[#101828]">+91 {formData.phone || "your number"}</strong> for document verification.
            </>
          }
          approvalChipText="Form submitted! Your application will be reviewed and approved within 24–48 hours."
          portalUrl={RIDER_APP_URL}
          portalLabel="Open Rider Portal"
          resetLabel="Submit Another Application"
          onReset={() => setSubmitted(false)}
        />
      </PartnerApplicationModal>

      <Footer />
    </div>
  );
}
