import { useState, useEffect, useCallback } from "react";
import AuthContext from "./AuthContextInstance";
import authService from "../services/authService";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("labelcheck_user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("labelcheck_token"));
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Validate and sync active session on mount
  useEffect(() => {
    let active = true;
    const initAuth = async () => {
      const storedToken = localStorage.getItem("labelcheck_token");
      if (!storedToken) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const response = await authService.getMe();
        if (active && response.success && response.user) {
          setUser(response.user);
          localStorage.setItem("labelcheck_user", JSON.stringify(response.user));
        }
      } catch (error) {
        console.error("Auth session verification failed:", error);
        localStorage.removeItem("labelcheck_token");
        localStorage.removeItem("labelcheck_user");
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    initAuth();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    if (data.success && data.token) {
      localStorage.setItem("labelcheck_token", data.token);
      localStorage.setItem("labelcheck_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  }, []);

  const register = useCallback(async (userData) => {
    const data = await authService.register(userData);
    if (data.success && data.token) {
      localStorage.setItem("labelcheck_token", data.token);
      localStorage.setItem("labelcheck_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  }, []);

  const googleLogin = useCallback(async (credential) => {
    const data = await authService.googleAuth(credential);
    if (data.success && data.token) {
      localStorage.setItem("labelcheck_token", data.token);
      localStorage.setItem("labelcheck_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("labelcheck_token");
    localStorage.removeItem("labelcheck_user");
    setIsLoggingOut(true);
    setToken(null);
    setUser(null);
    setTimeout(() => {
      setIsLoggingOut(false);
    }, 100);
  }, []);

  const updateUser = useCallback((updatedUserData) => {
    setUser((prev) => {
      const merged = { ...prev, ...updatedUserData };
      localStorage.setItem("labelcheck_user", JSON.stringify(merged));
      return merged;
    });
  }, []);

  const value = {
    user,
    token,
    isLoading,
    isLoggingOut,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    googleLogin,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
