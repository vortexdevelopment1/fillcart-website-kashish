import apiClient from "./apiClient.js";

/**
 * Extracts a user-facing error message with special handling for rate limits (429)
 * and validation errors (400).
 */
export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (!err) return fallback;
  if (err.status === 429 || err.code === "RATE_LIMITED") {
    return err.message || "Too many requests. Please try again later.";
  }
  if (err.status === 400 || err.code === "VALIDATION_ERROR") {
    return err.message || "Please check the information entered and try again.";
  }
  return err.message || fallback;
}

/**
 * Content & Public Form Services connecting storefront pages to backend API contracts
 */
export const contentService = {
  // --- CONTACT ---
  /**
   * Submit public customer contact message
   * Contract: POST /api/v1/contact
   */
  async submitContact({ fullName, email, phone, subject, message }) {
    const payload = {
      fullName: (fullName || "").trim(),
      email: (email || "").trim(),
      message: (message || "").trim(),
    };
    if (phone && phone.trim()) payload.phone = phone.trim();
    if (subject && subject.trim()) payload.subject = subject.trim();

    return apiClient.post("/contact", payload);
  },

  // --- CAREERS ---
  /**
   * Fetch active job openings with optional department and search query filters
   * Contract: GET /api/v1/careers/openings
   */
  async getCareerOpenings({ department, q } = {}) {
    const params = {};
    if (department && department !== "All") params.department = department;
    if (q && q.trim()) params.q = q.trim();

    const data = await apiClient.get("/careers/openings", { params });
    return Array.isArray(data) ? data : [];
  },

  /**
   * Submit job application for a career opening
   * Contract: POST /api/v1/careers/applications
   */
  async submitCareerApplication({
    fullName,
    name,
    email,
    phone,
    jobId,
    jobTitle,
    department,
    experience,
    resumeName,
    resumeUrl,
    coverNote,
  }) {
    const payload = {
      fullName: (fullName || name || "").trim(),
      email: (email || "").trim(),
      phone: (phone || "").trim(),
    };

    if (jobId) payload.jobId = String(jobId).trim();
    if (jobTitle) payload.jobTitle = String(jobTitle).trim();
    if (department) payload.department = String(department).trim();
    if (experience) payload.experience = String(experience).trim();
    if (resumeName) payload.resumeName = String(resumeName).trim();
    if (resumeUrl) payload.resumeUrl = String(resumeUrl).trim();
    if (coverNote && coverNote.trim()) payload.coverNote = coverNote.trim();

    return apiClient.post("/careers/applications", payload);
  },

  // --- PARTNERS (VENDOR & RIDER) ---
  /**
   * Submit retail merchant vendor application
   * Contract: POST /api/v1/partners/vendor-applications
   */
  async submitVendorApplication({
    storeName,
    ownerName,
    phone,
    email,
    category,
    city,
    address,
  }) {
    const payload = {
      storeName: (storeName || "").trim(),
      ownerName: (ownerName || "").trim(),
      phone: (phone || "").trim(),
      email: (email || "").trim(),
      city: (city || "").trim(),
      address: (address || "").trim(),
    };
    if (category && category.trim()) payload.category = category.trim();

    return apiClient.post("/partners/vendor-applications", payload);
  },

  /**
   * Submit delivery partner rider application
   * Contract: POST /api/v1/partners/rider-applications
   */
  async submitRiderApplication({
    fullName,
    phone,
    email,
    city,
    vehicleType,
    hasLicense,
  }) {
    const payload = {
      fullName: (fullName || "").trim(),
      phone: (phone || "").trim(),
      email: (email || "").trim(),
      city: (city || "").trim(),
      vehicleType: (vehicleType || "bike").trim(),
      hasLicense: (hasLicense || "yes").trim(),
    };

    return apiClient.post("/partners/rider-applications", payload);
  },

  // --- SUPPORT ---
  /**
   * Submit customer support message / ticket
   * Contract: POST /api/v1/support/messages
   */
  async submitSupportMessage({
    subject,
    category,
    orderId,
    description,
    fullName,
    email,
    phone,
  }) {
    const payload = {
      subject: (subject || "").trim(),
      category: (category || "Other Query").trim(),
      description: (description || "").trim(),
    };

    if (orderId && orderId.trim()) payload.orderId = orderId.trim();
    if (fullName && fullName.trim()) payload.fullName = fullName.trim();
    if (email && email.trim()) payload.email = email.trim();
    if (phone && phone.trim()) payload.phone = phone.trim();

    return apiClient.post("/support/messages", payload);
  },

  // --- NEWSLETTER ---
  /**
   * Subscribe an email address to marketing and platform updates
   * Contract: POST /api/v1/newsletter/subscribe
   */
  async subscribeNewsletter(email) {
    return apiClient.post("/newsletter/subscribe", {
      email: (email || "").trim(),
    });
  },

  // --- BLOGS ---
  /**
   * Fetch published blog posts with category and pagination
   * Contract: GET /api/v1/blogs
   */
  async getBlogs({ category, page = 1, limit = 10 } = {}) {
    const params = { page, limit };
    if (category && category !== "All") {
      params.category = category;
    }

    const res = await apiClient.get("/blogs", { params });
    const posts = Array.isArray(res) ? res : res?.posts || res?.data || [];
    const categories = res?.categories || [];
    const pagination = res?.pagination || { total: posts.length, page, limit, totalPages: 1 };

    return {
      posts,
      categories,
      pagination,
    };
  },

  /**
   * Fetch full article content for a single published blog by slug
   * Contract: GET /api/v1/blogs/:slug
   */
  async getBlogBySlug(slug) {
    return apiClient.get(`/blogs/${encodeURIComponent(slug)}`);
  },
};

export default contentService;
