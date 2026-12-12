import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import authClient, {
  getAccessToken,
  setAccessToken as setTokenInMemory,
  clearAccessToken,
  parseJwtPayload,
  onSessionExpired,
  canAttemptSilentRefresh,
} from "../../services/authClient.js";
import customerService from "../../services/customerService.js";
import { setOnUnauthorized } from "../../services/apiClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessTokenState] = useState(null);
  const [loading, setLoading] = useState(true);

  const buildUserFromToken = useCallback((token, profile = null, me = null) => {
    const payload = parseJwtPayload(token);
    if (!payload && !me) return null;
    const userId = me?.id || payload?.sub || payload?.userId || "";

    // Priority: edited customer_profiles fullName/phone > Central Auth /me > token claims > empty
    const fullName = (
      profile?.fullName ||
      me?.fullName ||
      payload?.fullName ||
      payload?.name ||
      ""
    ).trim();
    const email = (
      me?.email ||
      profile?.email ||
      payload?.email ||
      ""
    ).trim();
    const phone = (
      profile?.phone ||
      me?.phone ||
      payload?.phone ||
      ""
    ).trim();
    const avatarUrl = profile?.avatarUrl || "";

    return {
      id: userId,
      email,
      fullName,
      name: fullName,
      phone,
      avatarUrl,
      profile_picture: avatarUrl || undefined,
      role: payload?.role || "customer",
      accountType: me?.accountType || payload?.account_type || payload?.accountType || "CUSTOMER",
      status: me?.status || undefined,
      sessionId: payload?.session_id,
    };
  }, []);

  // Synchronize module variable with React state
  const updateSession = useCallback(
    (token, profile = null, me = null) => {
      if (token) {
        setTokenInMemory(token);
        setAccessTokenState(token);
        const built = buildUserFromToken(token, profile, me);
        if (built) {
          setUser(built);
        }
      } else {
        clearAccessToken();
        setAccessTokenState(null);
        setUser(null);
      }
    },
    [buildUserFromToken]
  );

  // Hydrate fullName/email/phone/avatarUrl from Central Auth (/auth/me) and website backend (/me/profile)
  const hydrateProfile = useCallback(
    async (token) => {
      if (!token) return;
      try {
        const [meResult, profileResult] = await Promise.allSettled([
          authClient.getMe(token),
          customerService.getProfile(),
        ]);

        const me = meResult.status === "fulfilled" ? meResult.value : null;
        const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
        const activeToken = getAccessToken() || token;

        // If 401 refresh cleared the session, do not restore dummy/partial user state
        if (!getAccessToken() && meResult.status === "rejected" && meResult.reason?.response?.status === 401) {
          updateSession(null);
          return;
        }

        const built = buildUserFromToken(activeToken, profile, me);
        if (built) {
          setAccessTokenState(activeToken);
          setUser(built);
        }
      } catch {
        // Non-fatal: keep token claims only (no dummy fallback data)
      }
    },
    [buildUserFromToken, updateSession]
  );

  // Guard against double invocation in React StrictMode
  const silentRefreshTriggered = useRef(false);

  // Register unauthorized handlers to bring user to logged out state if token refresh fails
  useEffect(() => {
    setOnUnauthorized(() => {
      updateSession(null);
    });
    const unsubscribe = onSessionExpired(() => {
      updateSession(null);
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [updateSession]);

  useEffect(() => {
    if (silentRefreshTriggered.current) return;
    silentRefreshTriggered.current = true;

    const restoreSession = async () => {
      if (!canAttemptSilentRefresh()) {
        updateSession(null);
        setLoading(false);
        return;
      }
      try {
        const refreshedToken = await authClient.refreshAccessToken();
        if (refreshedToken) {
          updateSession(refreshedToken);
          await hydrateProfile(refreshedToken);
        } else {
          updateSession(null);
        }
      } catch {
        updateSession(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, [updateSession, hydrateProfile]);

  /**
   * Log in using email & password
   */
  const login = useCallback(
    async ({ email, password }) => {
      const data = await authClient.login({ email, password });
      if (data?.accessToken) {
        updateSession(data.accessToken);
        await hydrateProfile(data.accessToken);
      }
      return data;
    },
    [updateSession, hydrateProfile]
  );

  /**
   * Log in using phone number & OTP
   */
  const loginWithOtp = useCallback(
    async ({ challengeId, otp, phone, accountType = "CUSTOMER", fullName }) => {
      const data = await authClient.otpLogin({ challengeId, otp, phone, accountType, fullName });
      if (data?.accessToken) {
        updateSession(data.accessToken);
        await hydrateProfile(data.accessToken);
      }
      return data;
    },
    [updateSession, hydrateProfile]
  );

  /**
   * Register a new account
   */
  const register = useCallback(
    async ({ email, password, fullName, phone, accountType = "CUSTOMER" }) => {
      const data = await authClient.register({ email, password, fullName, phone, accountType });
      if (data?.accessToken) {
        updateSession(data.accessToken);
        await hydrateProfile(data.accessToken);
      }
      return data;
    },
    [updateSession, hydrateProfile]
  );

  /**
   * Log out and terminate session
   */
  const logout = useCallback(async () => {
    try {
      await authClient.logout();
    } catch (e) {
      console.warn("Central Auth logout error:", e.message || e);
    } finally {
      updateSession(null);
    }
  }, [updateSession]);

  /**
   * Manually trigger token refresh
   */
  const refreshSession = useCallback(async () => {
    const token = await authClient.refreshAccessToken();
    if (token) {
      updateSession(token);
      await hydrateProfile(token);
      return token;
    }
    updateSession(null);
    return null;
  }, [updateSession, hydrateProfile]);

  const value = {
    user,
    setUser,
    accessToken,
    isAuthenticated: Boolean(accessToken),
    loading,
    login,
    loginWithOtp,
    register,
    logout,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export default AuthContext;
