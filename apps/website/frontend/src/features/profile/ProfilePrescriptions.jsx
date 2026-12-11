import React, { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Upload, FileText, Trash2, Loader2, CheckCircle2, AlertCircle, Info, X, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ProfileLayout from "./ProfileLayout.jsx";
import { useCart } from "../../lib/context/CartContext.jsx";
import customerService from "../../services/customerService.js";

const ALLOWED_PRESCRIPTION_TYPES = ["jpg", "jpeg", "png", "pdf"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function mapPrescriptionStatus(status) {
  const upper = String(status || "PENDING").toUpperCase();
  if (upper === "VERIFIED" || upper === "APPROVED") return "Verified";
  if (upper === "REJECTED" || upper === "DECLINED") return "Rejected";
  if (upper === "EXPIRED") return "Expired";
  return "Pending review";
}

export default function ProfilePrescriptions() {
  const { user, loadingUser } = useCart();
  const navigate = useNavigate();
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = "info") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchPrescriptions = useCallback(async () => {
    if (loadingUser) return;
    if (!user) {
      setPrescriptions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const list = await customerService.getPrescriptions();
      const arr = Array.isArray(list) ? list : list?.prescriptions || [];
      const mapped = arr.map((rx) => ({
        id: rx.id,
        doctorName: rx.doctorName || rx.patientName || rx.fileName || "Prescription Document",
        uploadDate: rx.createdAt
          ? new Date(rx.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "Recent",
        notes: rx.notes || "",
        status: mapPrescriptionStatus(rx.status),
        fileUrl: rx.fileUrl,
        fileName: rx.fileName,
        fileType: String(rx.fileType || "").toLowerCase(),
      }));
      setPrescriptions(mapped);
    } catch (err) {
      if (err?.status !== 401 && err?.response?.status !== 401) {
        setError(err?.message || "Failed to load prescriptions. Please try again.");
      }
      setPrescriptions([]);
    } finally {
      setLoading(false);
    }
  }, [user, loadingUser]);

  useEffect(() => {
    if (!loadingUser) {
      fetchPrescriptions();
    }
  }, [loadingUser, fetchPrescriptions]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_PRESCRIPTION_TYPES.includes(ext)) {
      showToast("Unsupported file format. Please upload a JPG, PNG, or PDF file.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast("File size exceeds 10 MB. Please choose a smaller document.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
      await customerService.uploadPrescriptionFile({ file });
      showToast("Prescription uploaded successfully and sent for verification.", "success");
      await fetchPrescriptions();
    } catch (err) {
      console.error("Prescription upload failed:", err);
      showToast(err?.message || "Failed to upload prescription. Please try again.", "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id) => {
    if (!id) return;
    if (!window.confirm("Are you sure you want to delete this prescription?")) return;
    try {
      await customerService.deletePrescription(id);
      showToast("Prescription deleted successfully.", "success");
      if (previewItem?.id === id) {
        handleClosePreview();
      }
      fetchPrescriptions();
    } catch (err) {
      console.error("Delete prescription failed:", err);
      showToast(err?.message || "Failed to delete prescription.", "error");
    }
  };

  const handleClosePreview = () => {
    if (previewBlobUrl && previewBlobUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewBlobUrl);
    }
    setPreviewBlobUrl("");
    setPreviewItem(null);
    setLoadingPreview(false);
  };

  const handleOpenPreview = async (rx) => {
    setPreviewItem(rx);
    setPreviewBlobUrl("");
    if (!rx?.id) return;

    if (rx.fileUrl && rx.fileUrl.startsWith("https://")) {
      setPreviewBlobUrl(rx.fileUrl);
      return;
    }

    setLoadingPreview(true);
    try {
      const objectUrl = await customerService.getPrescriptionFileBlobUrl(rx.id);
      setPreviewBlobUrl(objectUrl);
    } catch (err) {
      console.error("Preview prescription failed:", err);
      showToast(err?.message || "Unable to load prescription preview.", "error");
      setPreviewItem(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const displayPrescriptions = prescriptions;

  const toastStyles =
    toast?.type === "success"
      ? {
          bg: "#FFFFFF",
          border: "#16A34A",
          badgeBg: "#E6F4EA",
          badgeText: "#16603A",
          Icon: CheckCircle2,
        }
      : toast?.type === "error"
      ? {
          bg: "#FFFFFF",
          border: "#D92D20",
          badgeBg: "#FDECEC",
          badgeText: "#B42318",
          Icon: AlertCircle,
        }
      : {
          bg: "#FFFFFF",
          border: "#F5B800",
          badgeBg: "#FFF4CC",
          badgeText: "#7A5A00",
          Icon: Info,
        };

  return (
    <ProfileLayout activeTab="prescriptions" pageName="My Prescriptions">
      {/* Theme-Matched English Toast Alert */}
      {toast && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            backgroundColor: toastStyles.bg,
            border: `1.5px solid ${toastStyles.border}`,
            boxShadow: "0 10px 25px -5px rgba(16, 24, 40, 0.12)",
          }}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[99999] flex items-center gap-3 px-4 py-3 rounded-2xl max-w-[92vw] sm:max-w-md"
        >
          <span
            style={{
              backgroundColor: toastStyles.badgeBg,
              color: toastStyles.badgeText,
            }}
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          >
            <toastStyles.Icon size={16} />
          </span>
          <span className="text-xs sm:text-sm font-bold text-[#101828] leading-snug">
            {toast.message}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss alert"
            className="ml-1 text-[#667085] hover:text-[#101828] p-1 rounded-full hover:bg-[#F4F5F8] transition-colors cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 1. Header Card */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #ECECE6",
          borderRadius: "20px",
          boxShadow: "0 1px 2px rgba(16,24,40,.04)",
          padding: "24px 28px",
        }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1
            style={{
              fontSize: "30px",
              fontWeight: 800,
              color: "#101828",
              lineHeight: "36px",
            }}
            className="m-0"
          >
            My Prescriptions
          </h1>
          <p
            style={{
              fontSize: "15px",
              color: "#667085",
              marginTop: "4px",
            }}
            className="m-0"
          >
            Upload a prescription and order your medicines in one tap.
          </p>
        </div>

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          style={{
            height: "44px",
            borderRadius: "999px",
            backgroundColor: "#F5B800",
            color: "#101828",
            fontSize: "14px",
            fontWeight: 700,
            padding: "0 22px",
          }}
          className="hover:brightness-105 transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          <span>{uploading ? "Uploading..." : "Upload prescription"}</span>
        </button>
      </div>

      {/* 2. Dashed upload box */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          border: "2px dashed #D0D5DD",
          borderRadius: "20px",
          padding: "32px 24px",
        }}
        className="flex flex-col items-center justify-center text-center gap-3"
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "999px",
            backgroundColor: "#FFF4CC",
            color: "#936D00",
          }}
          className="flex items-center justify-center shrink-0"
        >
          {uploading ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} />}
        </div>
        <div>
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#101828" }} className="m-0">
            Upload doctor's prescription
          </h2>
          <p style={{ fontSize: "13px", color: "#667085", marginTop: "4px" }} className="m-0">
            JPG, PNG or PDF up to 10 MB
          </p>
        </div>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          style={{
            height: "44px",
            borderRadius: "999px",
            border: "1px solid #D0D5DD",
            backgroundColor: "#FFFFFF",
            color: "#101828",
            fontSize: "14px",
            fontWeight: 600,
            padding: "0 24px",
          }}
          className="hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {uploading ? "Uploading..." : "Choose file"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      {/* Error Banner */}
      {error && (
        <div
          style={{
            backgroundColor: "#FDECEC",
            border: "1px solid #FECDCA",
            borderRadius: "16px",
            padding: "16px 20px",
          }}
          className="flex items-center justify-between gap-3 text-xs font-bold text-[#A12121]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchPrescriptions}
            className="px-3 py-1 bg-white border border-[#FECDCA] rounded-full text-[#A12121] hover:bg-rose-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {(loadingUser || loading) && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #ECECE6",
            borderRadius: "20px",
            padding: "48px 24px",
          }}
          className="flex flex-col items-center justify-center gap-2"
        >
          <Loader2 size={24} className="animate-spin text-[#F5B800]" />
          <p style={{ fontSize: "14px", color: "#667085", fontWeight: 600 }}>
            Loading prescriptions...
          </p>
        </div>
      )}

      {/* Empty State */}
      {!loadingUser && !loading && displayPrescriptions.length === 0 && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #ECECE6",
            borderRadius: "20px",
            boxShadow: "0 1px 2px rgba(16,24,40,.04)",
            padding: "48px 24px",
          }}
          className="text-center flex flex-col items-center justify-center gap-2"
        >
          <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#101828" }} className="m-0">
            No prescriptions yet
          </h3>
          <p style={{ fontSize: "14px", color: "#667085" }} className="m-0">
            You haven't uploaded any prescriptions yet.
          </p>
        </div>
      )}

      {/* 3. Prescriptions Stack of Cards */}
      {!loadingUser && !loading && displayPrescriptions.length > 0 && (
        <div className="flex flex-col gap-4">
          {displayPrescriptions.map((rx) => {
            const statusStr = (rx.status || "").toLowerCase();
            const isVerified = statusStr.includes("verif");
            const isPending = statusStr.includes("pend");
            const isRejected = statusStr.includes("reject") || statusStr.includes("declined");

            return (
              <div
                key={rx.id}
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "20px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  padding: "20px 24px",
                }}
                className="flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap"
              >
                {/* Left: 64x76 document-icon thumb */}
                <div
                  style={{
                    width: "64px",
                    height: "76px",
                    borderRadius: "14px",
                    backgroundColor: "#F4F5F8",
                    border: "1px solid #ECECE6",
                    color: "#667085",
                  }}
                  className="flex items-center justify-center shrink-0"
                >
                  <FileText size={28} />
                </div>

                {/* Middle: Document/Doctor name, upload date, status pill */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3
                      style={{
                        fontSize: "16px",
                        fontWeight: 800,
                        color: "#101828",
                      }}
                      className="m-0 truncate"
                    >
                      {rx.doctorName || rx.fileName || "Prescription Document"}
                    </h3>

                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        borderRadius: "999px",
                        padding: "2px 10px",
                        backgroundColor: isVerified
                          ? "#E6F4EA"
                          : isPending
                          ? "#FFF4CC"
                          : "#FDECEC",
                        color: isVerified
                          ? "#16603A"
                          : isPending
                          ? "#7A5A00"
                          : "#A12121",
                      }}
                    >
                      {rx.status}
                    </span>
                  </div>

                  <p
                    style={{
                      fontSize: "13px",
                      color: "#667085",
                      marginTop: "4px",
                    }}
                    className="m-0"
                  >
                    Uploaded {rx.uploadDate || "Recent"} · {(rx.fileType || "document").toUpperCase()}
                  </p>
                </div>

                {/* Right: View + Delete + Order medicines / Upload new */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(rx)}
                    style={{
                      height: "44px",
                      borderRadius: "999px",
                      border: "1px solid #D0D5DD",
                      backgroundColor: "#FFFFFF",
                      color: "#101828",
                      fontSize: "14px",
                      fontWeight: 600,
                      padding: "0 20px",
                    }}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    View
                  </button>

                  {rx.id && (
                    <button
                      type="button"
                      onClick={() => handleDelete(rx.id)}
                      style={{
                        height: "44px",
                        width: "44px",
                        borderRadius: "999px",
                        border: "1px solid #FECDCA",
                        backgroundColor: "#FFFFFF",
                        color: "#B42318",
                      }}
                      title="Delete prescription"
                      className="hover:bg-rose-50 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

                  {isRejected ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        height: "44px",
                        borderRadius: "999px",
                        backgroundColor: "#F5B800",
                        color: "#101828",
                        fontSize: "14px",
                        fontWeight: 700,
                        padding: "0 20px",
                      }}
                      className="hover:brightness-105 transition-all shadow-xs cursor-pointer"
                    >
                      Upload new
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => navigate("/category/pharmacy")}
                      style={{
                        height: "44px",
                        borderRadius: "999px",
                        backgroundColor: "#F5B800",
                        color: "#101828",
                        fontSize: "14px",
                        fontWeight: 700,
                        padding: "0 20px",
                      }}
                      className="hover:brightness-105 transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Order medicines
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Prescription Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-[#ECECE6] shadow-xl">
            <div className="px-6 py-4 border-b border-[#ECECE6] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#101828] truncate m-0">
                  {previewItem.fileName || previewItem.doctorName || "Prescription"}
                </h2>
                <p className="text-xs text-[#667085] m-0 mt-0.5">
                  Uploaded {previewItem.uploadDate} · {previewItem.status}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewBlobUrl && (
                  <a
                    href={previewBlobUrl}
                    download={previewItem.fileName || "prescription"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D0D5DD] text-xs font-bold text-[#101828] hover:bg-slate-50"
                  >
                    <ExternalLink size={13} />
                    Open
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClosePreview}
                  aria-label="Close preview"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#F6F6F2] flex-1 overflow-auto flex items-center justify-center min-h-[320px]">
              {loadingPreview ? (
                <div className="flex flex-col items-center gap-2 text-xs font-semibold text-[#667085]">
                  <Loader2 size={24} className="animate-spin text-[#F5B800]" />
                  <span>Loading document...</span>
                </div>
              ) : previewBlobUrl ? (
                previewItem.fileType === "pdf" ? (
                  <iframe
                    src={previewBlobUrl}
                    title={previewItem.fileName || "Prescription PDF"}
                    className="w-full h-[65vh] rounded-xl bg-white border border-[#ECECE6]"
                  />
                ) : (
                  <img
                    src={previewBlobUrl}
                    alt={previewItem.fileName || "Prescription preview"}
                    className="max-w-full max-h-[65vh] object-contain rounded-xl border border-[#ECECE6] bg-white"
                  />
                )
              ) : (
                <p className="text-xs font-semibold text-[#667085]">
                  Document preview unavailable.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </ProfileLayout>
  );
}
