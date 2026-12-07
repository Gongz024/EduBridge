
import { useCallback, useEffect, useMemo, useState } from "react";
import { authApi } from "../api";
import {
  clearToken,
  getToken,
  setToken,
  setUnauthorizedHandler,
} from "../api/token";
import { AuthContext } from "./AuthContext";

const VALID_ROLES = ["TEACHER", "STUDENT", "PARENT"];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  // Automatically log out when the API rejects the stored JWT.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Restore the authenticated session from the stored JWT.
  useEffect(() => {
    if (!getToken()) return undefined;

    let cancelled = false;

    authApi
      .me()
      .then((currentUser) => {
        if (cancelled) return;

        if (VALID_ROLES.includes(currentUser?.role)) {
          setUser(currentUser);
        } else {
          clearToken();
          setUser(null);
        }
      })
      .catch(() => {
        // Invalid tokens are handled by the unauthorized handler.
        // Other errors leave the user signed out.
        if (!cancelled) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Complete login or signup after validating the returned account.
  const completeAuth = useCallback(({ token, user: authUser }) => {
    if (!token || !VALID_ROLES.includes(authUser?.role)) {
      throw new Error("Invalid authentication response or account role.");
    }

    setToken(token);
    setUser(authUser);

    return authUser;
  }, []);

  const login = useCallback(
    async (email, password) =>
      completeAuth(await authApi.login(email, password)),
    [completeAuth],
  );

  // Public registration remains restricted to teacher accounts.
  const signup = useCallback(
    async (details) =>
      completeAuth(
        await authApi.signup(details),
      ),
    [completeAuth],
  );

  const value = useMemo(
    // updateUser: replace the signed-in user's details after they edit their profile
    () => ({ user, loading, login, signup, logout, updateUser: setUser }),
    [user, loading, login, signup, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
