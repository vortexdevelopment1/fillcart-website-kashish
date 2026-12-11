/**
 * Centralized Configuration for Frontend API Clients
 *
 * Defaults target local loopback (127.0.0.1) instead of localhost to prevent
 * cross-host cookie/CORS mismatches in browser environments.
 */

// Central Auth Service (Default: http://127.0.0.1:4000/api/v1)
export const AUTH_URL = (
  import.meta.env.VITE_AUTH_URL ||
  import.meta.env.VITE_AUTH_API_URL ||
  (import.meta.env.PROD
    ? "https://fillcarts-backend.onrender.com/api/v1"
    : "http://127.0.0.1:4000/api/v1")
).trim().replace(/\/+$/, "");

// Customer Website Storefront API (mounted under Unified Backend port 4000 at /api/v1/website)
export const API_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_WEBSITE_API_URL ||
  (import.meta.env.PROD
    ? "https://fillcarts-backend.onrender.com/api/v1/website"
    : "http://127.0.0.1:4000/api/v1/website")
).trim().replace(/\/+$/, "");
