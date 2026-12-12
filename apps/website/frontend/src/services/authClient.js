import axios from "axios";
import { coordinateWebLockRefresh } from "@fillcart/ui-web";
import { AUTH_URL } from "./config.js";

// Canonical Central Auth base URL (e.g. http://127.0.0.1:4000/api/v1)
const AUTH_BASE_URL = AUTH_URL;

/**
 * Pure dependency-free JWT payload decoder
 */
export function parseJwtPayload(token) {
  if (!token || typeof token !== "string") return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

// In-memory access token storage (never written to localStorage or persistent storage)
let inMemoryAccessToken = null;

export const getAccessToken = () => inMemoryAccessToken;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const clearAccessToken = () => {
  inMemoryAccessToken = null;
};

// Fallback storage key for refresh token (used across page reloads on HTTP 127.0.0.1 where __Host- cookies are rejected without TLS)
const REFRESH_TOKEN_STORAGE_KEY = "fillcart_rt_fallback";
// Non-secret hint flag indicating an active HTTPS session so pure guests skip /auth/refresh on boot
const SESSION_HINT_STORAGE_KEY = "fillcart_session_hint";

export const getFallbackRefreshToken = () => {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    return sessionStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setFallbackRefreshToken = (token) => {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    if (token) {
      sessionStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {}
};

export const clearFallbackRefreshToken = () => {
  setFallbackRefreshToken(null);
};

export const setSessionHint = (active) => {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (active) {
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, "1");
    } else {
      localStorage.removeItem(SESSION_HINT_STORAGE_KEY);
    }
  } catch {}
};

export const hasSessionHint = () => {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    return localStorage.getItem(SESSION_HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

export const canAttemptSilentRefresh = () => {
  if (isTokenFresh()) return true;
  if (getFallbackRefreshToken()) return true;
  // On HTTPS, HttpOnly __Host-fillcart-rt cookie can restore a session across tabs when hint is set
  if (typeof window !== "undefined" && window.location?.protocol === "https:" && hasSessionHint()) {
    return true;
  }
  return false;
};

export const isTokenFresh = () => {
  if (!inMemoryAccessToken) return false;
  const payload = parseJwtPayload(inMemoryAccessToken);
  if (!payload?.exp) return false;
  // Consider fresh if expiration is at least 30 seconds into the future
  return payload.exp * 1000 > Date.now() + 30000;
};

// Dedicated axios instance for Central Auth operations with credentials included
const authHttp = axios.create({
  baseURL: AUTH_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Normalize request URLs so that paths starting with /api/v1 do not duplicate baseURL
authHttp.interceptors.request.use((config) => {
  if (config.url && config.url.startsWith("/api/v1/")) {
    config.url = config.url.replace(/^\/api\/v1/, "");
  }
  return config;
});

let onUnauthorizedListeners = [];

export const onSessionExpired = (cb) => {
  if (typeof cb === "function") {
    onUnauthorizedListeners.push(cb);
  }
  return () => {
    onUnauthorizedListeners = onUnauthorizedListeners.filter((fn) => fn !== cb);
  };
};

function notifySessionExpired(err) {
  onUnauthorizedListeners.forEach((fn) => {
    try {
      fn(err);
    } catch (e) {
      console.warn("Session expiration callback error:", e);
    }
  });
}

/**
 * Central Auth Client Services (communicates with Central Auth on port 4000)
 */
const authClient = {
  /**
   * Register a new Customer account
   * POST /auth/register
   */
  async register({ email, password, fullName, phone, accountType = "CUSTOMER" }) {
    const response = await authHttp.post("/auth/register", {
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      phone: phone ? phone.trim() : undefined,
      accountType,
    });
    if (response.data?.accessToken) {
      setAccessToken(response.data.accessToken);
      setSessionHint(true);
    }
    if (response.data?.refreshToken) {
      setFallbackRefreshToken(response.data.refreshToken);
    }
    return response.data;
  },

  /**
   * Authenticate with email & password
   * POST /auth/login
   */
  async login({ email, password }) {
    const response = await authHttp.post("/auth/login", {
      email: email.trim(),
      password,
    });
    if (response.data?.accessToken) {
      setAccessToken(response.data.accessToken);
      setSessionHint(true);
    }
    if (response.data?.refreshToken) {
      setFallbackRefreshToken(response.data.refreshToken);
    }
    return response.data;
  },

  /**
   * Execute single-use rolling refresh token rotation via HttpOnly cookie (or fallback token body)
   * POST /auth/refresh
   */
  async refresh() {
    const fallbackRt = getFallbackRefreshToken();
    const payload = fallbackRt ? { refreshToken: fallbackRt } : {};
    const response = await authHttp.post("/auth/refresh", payload);
    if (response.data?.accessToken) {
      setAccessToken(response.data.accessToken);
      setSessionHint(true);
    }
    if (response.data?.refreshToken) {
      setFallbackRefreshToken(response.data.refreshToken);
    }
    return response.data;
  },

  /**
   * Fetch authenticated user details from Central Auth
   * GET /auth/me (retries once via normal refresh flow on 401)
   */
  async getMe(tokenOverride, _retried = false) {
    const token = tokenOverride || getAccessToken();
    if (!token) return null;
    try {
      const response = await authHttp.get("/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data?.data || response.data || null;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 && !_retried && canAttemptSilentRefresh()) {
        const refreshedToken = await authClient.refreshAccessToken();
        if (refreshedToken) {
          return authClient.getMe(refreshedToken, true);
        }
      }
      throw err;
    }
  },

  /**
   * Terminate authenticated session family
   * POST /auth/logout
   */
  async logout() {
    try {
      const token = getAccessToken();
      const fallbackRt = getFallbackRefreshToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const payload = fallbackRt ? { refreshToken: fallbackRt } : {};
      await authHttp.post("/auth/logout", payload, { headers });
    } finally {
      clearAccessToken();
      clearFallbackRefreshToken();
      setSessionHint(false);
    }
  },

  /**
   * Request phone verification OTP (MSG91 gateway)
   * POST /auth/otp/send
   */
  async sendOtp({ phone, accountType = "CUSTOMER", purpose = "PHONE_VERIFICATION" }) {
    const response = await authHttp.post("/auth/otp/send", {
      phone: phone.trim(),
      accountType,
      purpose,
    });
    return response.data;
  },

  /**
   * Verify phone OTP challenge (phone verification only, returns no tokens)
   * POST /auth/otp/verify
   */
  async verifyOtp({ challengeId, otp, phone, accountType = "CUSTOMER", purpose = "PHONE_VERIFICATION" }) {
    const response = await authHttp.post("/auth/otp/verify", {
      challengeId,
      otp: otp.trim(),
      phone: phone.trim(),
      accountType,
      purpose,
    });
    return response.data;
  },

  /**
   * Authenticate (or auto-provision) with phone OTP and receive Central Auth tokens
   * POST /auth/otp/login
   */
  async otpLogin({ challengeId, otp, phone, accountType = "CUSTOMER", fullName }) {
    const response = await authHttp.post("/auth/otp/login", {
      challengeId,
      otp: otp.trim(),
      phone: phone.trim(),
      accountType,
      ...(fullName ? { fullName: fullName.trim() } : {}),
    });
    if (response.data?.accessToken) {
      setAccessToken(response.data.accessToken);
      setSessionHint(true);
    }
    if (response.data?.refreshToken) {
      setFallbackRefreshToken(response.data.refreshToken);
    }
    return response.data;
  },

  /**
   * Cross-tab coordinated token refresh using @fillcart/ui-web Web Locks API
   */
  async refreshAccessToken() {
    return await coordinateWebLockRefresh(
      async () => {
        try {
          const fallbackRt = getFallbackRefreshToken();
          const payload = fallbackRt ? { refreshToken: fallbackRt } : {};
          const res = await authHttp.post("/auth/refresh", payload);
          if (res.data?.accessToken) {
            setAccessToken(res.data.accessToken);
            setSessionHint(true);
            if (res.data?.refreshToken) {
              setFallbackRefreshToken(res.data.refreshToken);
            }
            return res.data.accessToken;
          }
          return null;
        } catch (err) {
          clearAccessToken();
          clearFallbackRefreshToken();
          setSessionHint(false);
          notifySessionExpired(err);
          throw err;
        }
      },
      () => isTokenFresh()
    );
  },
};

export { AUTH_BASE_URL };
export default authClient;
