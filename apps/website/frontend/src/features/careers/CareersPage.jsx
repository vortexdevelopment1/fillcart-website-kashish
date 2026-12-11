import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { contentService, getErrorMessage } from "../../services/contentService.js";
import { useDebounce } from "../../lib/hooks/useDebounce.js";
import {
  Briefcase, MapPin, Clock, ArrowRight, CheckCircle2, Users, Heart,
  Zap, ShieldCheck, Search, ChevronRight, X, Sparkles, Building2, Code,
  Megaphone, Navigation, Store, Bike, Layers, Award, ShieldAlert, FileText, Upload
} from "lucide-react";

// Curated Unsplash Department Photos matching FillCarts Hyperlocal Team Roles
const DEPARTMENT_IMAGE_MAP = {
  Engineering: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80",
  "Merchant Success": "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=800&auto=format&fit=crop&q=80",
  "Fleet Operations": "https://images.unsplash.com/photo-1587560699334-bea93391dcef?w=800&auto=format&fit=crop&q=80",
  "City Logistics": "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80"
};

const hyperlocalImpact = [
  {
    icon: Store,
    bg: "bg-[#FCF4E3]",
    color: "text-[#111925]",
    title: "Empower Local Kiranas",
    desc: "We bring neighbourhood shopkeepers online without forcing expensive dark-store displacement."
  },
  {
    icon: Navigation,
    bg: "bg-[#FCF4E3]",
    color: "text-[#111925]",
    title: "Deep Geospatial Tech",
    desc: "Build sub-second dispatch algorithms, H3 spatial grid indexing, and real-time GPS tracking."
  },
  {
    icon: Bike,
    bg: "bg-amber-50",
    color: "text-[#F59E0B]",
    title: "Fleet Welfare First",
    desc: "100% medical insurance, transparent earnings, and instant daily payout pipelines for riders."
  },
  {
    icon: Zap,
    bg: "bg-[#FCF4E3]",
    color: "text-[#111925]",
    title: "15-Minute Fulfillment",
    desc: "Solve the last-100-meter delivery challenges in hyper-dense urban Indian neighbourhoods."
  }
];

function getDeptIcon(department) {
  switch (department) {
    case "Engineering":
      return Code;
    case "Merchant Success":
      return Store;
    case "Fleet Operations":
      return Bike;
    case "City Logistics":
      return Building2;
    default:
      return Briefcase;
  }
}

export default function CareersPage() {
  const [selectedDept, setSelectedDept] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedJob, setSelectedJob] = useState(null);
  const [showAppForm, setShowAppForm] = useState(false);

  // Job Openings API State
  const [openings, setOpenings] = useState([]);
  const [loadingOpenings, setLoadingOpenings] = useState(true);
  const [openingsError, setOpeningsError] = useState(null);

  // Application Form State
  const [appForm, setAppForm] = useState({
    name: "",
    email: "",
    phone: "",
    experience: "3-5 Years",
    resumeName: "",
    coverNote: ""
  });
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const fileInputRef = useRef(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  useEffect(() => {
    let isMounted = true;
    async function loadOpenings() {
      setLoadingOpenings(true);
      setOpeningsError(null);
      try {
        const data = await contentService.getCareerOpenings({
          department: selectedDept !== "All" ? selectedDept : undefined,
          q: debouncedSearchQuery.trim() || undefined,
        });
        if (isMounted) {
          setOpenings(data);
          setLoadingOpenings(false);
        }
      } catch (err) {
        if (isMounted) {
          setOpeningsError(getErrorMessage(err, "Failed to load career openings."));
          setLoadingOpenings(false);
        }
      }
    }
    loadOpenings();
    return () => {
      isMounted = false;
    };
  }, [selectedDept, debouncedSearchQuery]);

  const departments = ["All", "Engineering", "Merchant Success", "Fleet Operations", "City Logistics"];

  const handleApplyClick = (job) => {
    setSelectedJob(job);
    setShowAppForm(true);
    setFormSubmitted(false);
    setFormError(null);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!appForm.name.trim() || !appForm.email.trim() || !appForm.phone.trim()) {
      setFormError("Please fill in your full name, email, and phone number.");
      return;
    }

    setFormSubmitting(true);
    try {
      await contentService.submitCareerApplication({
        fullName: appForm.name,
        email: appForm.email,
        phone: appForm.phone,
        experience: appForm.experience,
        jobId: selectedJob?.id,
        jobTitle: selectedJob?.title,
        department: selectedJob?.department,
        resumeName: appForm.resumeName || undefined,
        coverNote: appForm.coverNote || undefined,
      });
      setFormSubmitting(false);
      setFormSubmitted(true);
    } catch (err) {
      setFormSubmitting(false);
      const msg = getErrorMessage(err, "Failed to submit career application. Please try again.");
      setFormError(msg);
    }
  };

  return (
    <div className="bg-[#FFFFFF] min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
      {/* Shared Common Navbar */}
      <Navbar hideCategoryNav={true} searchPlaceholder="Search career opportunities at FillCarts..." />


      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-slate-100 py-12 md:py-16 px-4 sm:px-6 relative">
        <div className="max-w-6xl mx-auto grid md:grid-cols-12 gap-8 md:gap-12 items-center">
          <div className="md:col-span-7 space-y-5 text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#F59E0B] bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200/80 mb-1">
              <Sparkles size={13} /> We Are Hiring
            </span>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-[#111925] leading-[1.12] tracking-tight">
              Build the future of <br />
              <span className="text-[#111925] relative inline-block">
                hyperlocal commerce.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 font-medium max-w-xl leading-relaxed">
              Join FillCarts to empower local kiranas, optimize sub-second geospatial dispatch algorithms, and build fair earnings infrastructure for delivery partners.
            </p>

            <div className="flex items-center gap-3 pt-2 flex-wrap justify-center sm:justify-start">
              <a
                href="#open-positions"
                className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-7 py-3.5 rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-2 cursor-pointer group"
              >
                <span>View Open Positions ({openings.length})</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </a>

              <a
                href="#our-impact"
                className="bg-[#FFFFFF] hover:bg-[#FCF4E3] text-[#111925] border border-[#ECEEF2] font-extrabold px-6 py-3.5 rounded-xl text-xs sm:text-sm transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                <span>Our Engineering Culture</span>
              </a>
            </div>
          </div>

          {/* Right Hero Image Card */}
          <div className="md:col-span-5 relative">
            <div className="bg-white border-2 border-[#ECEEF2] rounded-3xl overflow-hidden shadow-lg group">
              <div className="aspect-4/3 relative overflow-hidden bg-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80"
                  alt="FillCarts Engineering Team"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent flex items-end p-5">
                  <div className="text-white text-left">
                    <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1 inline-block">
                      🔥 High-Growth Culture
                    </span>
                    <h3 className="text-lg font-extrabold text-white">FillCarts Tech & Ops Teams</h3>
                    <p className="text-xs text-slate-200 font-medium">Building scalable systems for 10M+ neighbourhood customers.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN BODY */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-16 flex-1 w-full text-left">

        {/* 2. OUR HYPERLOCAL IMPACT & TECH CULTURE */}
        <section id="our-impact" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#111925] bg-[#FCF4E3] px-3 py-1 rounded-full border border-[#ECEEF2]/80 mb-1">
                <Sparkles size={13} /> Our Mission & Tech
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111925]">
                Why Work With FillCarts?
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full w-fit">
              ✓ Impacting Millions of Local Lives
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {hyperlocalImpact.map((item, i) => (
              <div
                key={i}
                className="bg-white border border-[#ECEEF2] hover:border-[#FEC201] rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-md text-left space-y-3 group"
              >
                <div className={`w-11 h-11 rounded-2xl ${item.bg} ${item.color} flex items-center justify-center font-bold group-hover:scale-110 transition-transform`}>
                  <item.icon size={22} />
                </div>
                <h3 className="font-extrabold text-base text-[#111925] group-hover:text-[#111925] transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. OPEN POSITIONS & SEARCH */}
        <section id="open-positions" className="space-y-8">
          <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#F59E0B] bg-amber-50 px-3 py-1 rounded-full border border-amber-200/80 mb-1">
                  <Briefcase size={13} /> Open Positions
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111925]">
                  Explore Job Opportunities
                </h2>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="Search role, skill, or location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[#FFFFFF] border border-slate-200 text-xs font-semibold rounded-full pl-9 pr-4 py-2.5 w-full focus:outline-none focus:border-[#FEC201]"
                />
              </div>
            </div>

            {/* Department Chips Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-black text-slate-400 uppercase text-[10px] mr-1">Department:</span>
              {departments.map((dept) => (
                <button
                  key={dept}
                  onClick={() => setSelectedDept(dept)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all border cursor-pointer ${
                    selectedDept === dept
                      ? "bg-[#FEC201] text-[#111925] border-[#FEC201] shadow-xs"
                      : "bg-[#FFFFFF] border-slate-200 text-slate-700 hover:bg-[#FCF4E3] hover:border-[#FEC201]"
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          {/* Job Listings Grid */}
          <div className="space-y-4">
            {loadingOpenings ? (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-12 text-center max-w-md mx-auto shadow-xs space-y-3">
                <Briefcase size={36} className="text-[#FEC201] mx-auto animate-pulse" />
                <h3 className="text-base font-extrabold text-[#111925]">Loading career openings...</h3>
                <p className="text-xs text-slate-500 font-medium">Fetching active opportunities from FillCarts teams.</p>
              </div>
            ) : openingsError ? (
              <div className="bg-white border border-red-200 rounded-3xl p-8 text-center max-w-md mx-auto shadow-xs space-y-3">
                <p className="text-xs font-bold text-red-600">{openingsError}</p>
                <button
                  onClick={() => { setSelectedDept("All"); setSearchQuery(""); }}
                  className="bg-[#FEC201] text-[#111925] font-extrabold text-xs px-5 py-2.5 rounded-full shadow-sm cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : openings.length === 0 ? (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-12 text-center max-w-md mx-auto shadow-xs">
                <Briefcase size={36} className="text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-extrabold text-[#111925]">No matching roles found</h3>
                <p className="text-xs text-slate-500 mb-4 font-medium">Try adjusting your search query or department filter.</p>
                <button
                  onClick={() => { setSelectedDept("All"); setSearchQuery(""); }}
                  className="bg-[#FEC201] text-[#111925] font-extrabold text-xs px-5 py-2.5 rounded-full shadow-sm cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              openings.map((job) => {
                const DeptIcon = getDeptIcon(job.department);
                const deptImage = DEPARTMENT_IMAGE_MAP[job.department] || DEPARTMENT_IMAGE_MAP.Engineering;
                const jobDesc = job.description || job.desc || "";
                const jobExp = job.experience || job.exp || "Relevant experience";
                const jobTag = job.tag || job.department || "Full-Time";

                return (
                  <div
                    key={job.id}
                    className="bg-white border border-[#ECEEF2] hover:border-[#FEC201] rounded-3xl p-6 shadow-xs hover:shadow-md transition-all duration-300 space-y-4 group overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#FCF4E3] text-[#111925] flex items-center justify-center font-bold shrink-0 group-hover:scale-105 transition-transform">
                          <DeptIcon size={22} />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#ECEEF2]">
                              {job.department}
                            </span>
                            <span className="text-[10px] font-black uppercase text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                              {jobTag}
                            </span>
                          </div>

                          <h3 className="text-lg font-extrabold text-[#111925] group-hover:text-[#111925] transition-colors">
                            {job.title}
                          </h3>

                          <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 flex-wrap">
                            <span className="flex items-center gap-1"><MapPin size={13} className="text-[#111925]" /> {job.location}</span>
                            <span className="flex items-center gap-1"><Clock size={13} className="text-slate-400" /> {job.type || "Full-Time"}</span>
                            <span className="flex items-center gap-1"><Briefcase size={13} className="text-slate-400" /> {jobExp}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setSelectedJob(job)}
                          className="bg-[#FFFFFF] hover:bg-[#FCF4E3] text-[#111925] border border-[#ECEEF2] font-extrabold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => handleApplyClick(job)}
                          className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-5 py-2.5 rounded-xl text-xs shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Apply Now</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 font-medium leading-relaxed pt-2 border-t border-slate-100">
                      {jobDesc}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {/* JOB DETAILS MODAL */}
      {selectedJob && !showAppForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#ECEEF2] rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 text-left">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#ECEEF2] inline-block mb-1">
                  {selectedJob.department} • {selectedJob.location}
                </span>
                <h3 className="text-xl font-extrabold text-[#111925]">{selectedJob.title}</h3>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-extrabold text-[#111925] uppercase text-[11px] mb-1">Role Description</h4>
                <p className="text-slate-600 font-medium leading-relaxed">{selectedJob.desc}</p>
              </div>

              <div>
                <h4 className="font-extrabold text-[#111925] uppercase text-[11px] mb-2">Key Requirements</h4>
                <ul className="space-y-2">
                  {selectedJob.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2 text-slate-700 font-semibold">
                      <CheckCircle2 size={15} className="text-[#111925] shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => handleApplyClick(selectedJob)}
                className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-6 py-2.5 rounded-xl text-xs shadow-md transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>Apply for this Position</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPLICATION FORM MODAL */}
      {showAppForm && selectedJob && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#ECEEF2] rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 text-left">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#ECEEF2] inline-block mb-1">
                  Application Form
                </span>
                <h3 className="text-xl font-extrabold text-[#111925]">Apply for {selectedJob.title}</h3>
              </div>
              <button
                onClick={() => { setShowAppForm(false); setSelectedJob(null); }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {formSubmitted ? (
              <div className="bg-[#FCF4E3] border border-[#ECEEF2] rounded-2xl p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#FEC201] text-[#111925] flex items-center justify-center mx-auto font-bold">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="text-lg font-extrabold text-[#111925]">Application Submitted! 🎉</h4>
                <p className="text-xs text-slate-600 font-medium">
                  Thank you <strong>{appForm.name}</strong>. Our talent acquisition team will review your application for <strong>{selectedJob.title}</strong> and reach out shortly.
                </p>
                <button
                  onClick={() => { setShowAppForm(false); setSelectedJob(null); }}
                  className="bg-[#FEC201] text-[#111925] font-extrabold text-xs px-5 py-2.5 rounded-full shadow-sm cursor-pointer mt-2"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold text-xs"
                  >
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block font-extrabold text-[#111925] mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Ananya Roy"
                    value={appForm.name}
                    onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                    className="w-full bg-[#FFFFFF] border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FEC201]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-extrabold text-[#111925] mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      placeholder="name@example.com"
                      value={appForm.email}
                      onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                      className="w-full bg-[#FFFFFF] border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FEC201]"
                    />
                  </div>

                  <div>
                    <label className="block font-extrabold text-[#111925] mb-1">Phone Number *</label>
                    <input
                      required
                      type="tel"
                      placeholder="9876543210"
                      value={appForm.phone}
                      onChange={(e) => setAppForm({ ...appForm, phone: e.target.value })}
                      className="w-full bg-[#FFFFFF] border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FEC201]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-[#111925] mb-1">Years of Relevant Experience</label>
                  <select
                    value={appForm.experience}
                    onChange={(e) => setAppForm({ ...appForm, experience: e.target.value })}
                    className="w-full bg-[#FFFFFF] border border-slate-200 rounded-xl px-3 py-2 font-bold text-xs focus:outline-none focus:border-[#FEC201] cursor-pointer"
                  >
                    <option>1-3 Years</option>
                    <option>3-5 Years</option>
                    <option>5-8 Years</option>
                    <option>8+ Years</option>
                  </select>
                </div>

                <div>
                  <label className="block font-extrabold text-[#111925] mb-1">Attach Resume / CV (PDF / DOCX)</label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setAppForm((prev) => ({ ...prev, resumeName: file.name }));
                      }
                    }}
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-slate-300 bg-[#FFFFFF] rounded-xl p-3 text-center cursor-pointer hover:border-[#FEC201] transition-colors"
                  >
                    <Upload size={18} className="text-slate-400 mx-auto mb-1" />
                    {appForm.resumeName ? (
                      <span className="text-[11px] text-[#16803C] font-bold flex items-center justify-center gap-1">
                        <CheckCircle2 size={13} /> {appForm.resumeName}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-semibold">Click to upload your resume (Optional)</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-extrabold text-[#111925] mb-1">Why FillCarts? (Short Cover Note)</label>
                  <textarea
                    rows={2}
                    placeholder="Briefly tell us why you are interested in this role..."
                    value={appForm.coverNote}
                    onChange={(e) => setAppForm({ ...appForm, coverNote: e.target.value })}
                    className="w-full bg-[#FFFFFF] border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FEC201]"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAppForm(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formSubmitting}
                    className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-6 py-2.5 rounded-xl text-xs shadow-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {formSubmitting ? "Submitting..." : "Submit Application"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Shared Footer */}
      <Footer />
    </div>
  );
}
