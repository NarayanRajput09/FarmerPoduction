import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../services/api";
import { disconnectSocket, getSocket } from "../services/socket";
import { User, UserRole } from "../types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUserState: (u: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const ACCESS_KEY = "kisanslot_access_token";
const REFRESH_KEY = "kisanslot_refresh_token";
const USER_KEY = "kisanslot_user_cache";

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "farmer":
      return "/farmer";
    case "staff":
      return "/staff";
    case "officer":
      return "/government";
    case "admin":
      return "/admin";
    default:
      return "/";
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const cached = localStorage.getItem(USER_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    disconnectSocket();
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem(ACCESS_KEY);
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.get<User>("/auth/me");
      setUser(res.data);
      localStorage.setItem(USER_KEY, JSON.stringify(res.data));
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
    const onExpired = () => clearSession();
    window.addEventListener("kisanslot:session-expired", onExpired);
    return () => window.removeEventListener("kisanslot:session-expired", onExpired);
  }, [refreshProfile, clearSession]);

  useEffect(() => {
    if (user?.id) {
      const socket = getSocket();
      socket.emit("join_user", { user_id: user.id });
      if (user.assigned_centre_id) {
        socket.emit("join_centre", { centre_id: user.assigned_centre_id });
      }
    }
  }, [user?.id, user?.assigned_centre_id]);

  const login = async (identifier: string, password: string): Promise<User> => {
    const res = await api.post<{
      access_token: string;
      refresh_token: string;
      user: User;
    }>("/auth/login", { identifier, password });
    localStorage.setItem(ACCESS_KEY, res.data.access_token);
    localStorage.setItem(REFRESH_KEY, res.data.refresh_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await api.post<{
      access_token: string;
      refresh_token: string;
      user: User;
    }>("/auth/register", payload);
    localStorage.setItem(ACCESS_KEY, res.data.access_token);
    localStorage.setItem(REFRESH_KEY, res.data.refresh_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async (): Promise<void> => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    try {
      await api.post("/auth/logout", { refresh_token: refreshToken });
    } catch {
      // Clear local session regardless of server/network response
    } finally {
      clearSession();
    }
  };

  const setUserState = (u: User) => {
    setUser(u);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshProfile,
        setUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
