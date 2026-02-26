"use client";

import { useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { authApi, LoginRequest, RegisterRequest } from "@/lib/api/auth";

export function useAuth() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading,
    login: storeLogin,
    logout: storeLogout,
    setUser,
    setLoading,
  } = useAuthStore();

  // Check auth status on mount
  useEffect(() => {
    const checkAuth = async () => {
      if (typeof window === "undefined") return;

      const token = localStorage.getItem("access_token");
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const userData = await authApi.getMe();
        setUser(userData);
      } catch (error) {
        // Token invalid - clear it
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [setUser, setLoading]);

  const register = useCallback(
    async (data: RegisterRequest) => {
      const response = await authApi.register(data);
      storeLogin(response.user, response.access_token, response.refresh_token);
      router.push("/dashboard");
      return response;
    },
    [storeLogin, router]
  );

  const login = useCallback(
    async (data: LoginRequest) => {
      const response = await authApi.login(data);
      storeLogin(response.user, response.access_token, response.refresh_token);
      router.push("/dashboard");
      return response;
    },
    [storeLogin, router]
  );

  const logout = useCallback(() => {
    storeLogout();
    router.push("/login");
  }, [storeLogout, router]);

  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    storeLogout();
    router.push("/");
  }, [storeLogout, router]);

  return {
    user,
    isAuthenticated,
    isLoading,
    register,
    login,
    logout,
    deleteAccount,
  };
}

// Hook for protecting routes
export function useRequireAuth(redirectTo = "/login") {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(redirectTo);
    }
  }, [isAuthenticated, isLoading, router, redirectTo]);

  return { isAuthenticated, isLoading };
}

// Hook for redirecting authenticated users (e.g., from login page)
export function useRedirectIfAuthenticated(redirectTo = "/dashboard") {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(redirectTo);
    }
  }, [isAuthenticated, isLoading, router, redirectTo]);

  return { isAuthenticated, isLoading };
}
