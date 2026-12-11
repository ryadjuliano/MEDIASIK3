import { createContext, useContext, useState, useCallback } from "react";
import httpClient from "../api/httpClient";
import { ADMIN_PANEL_ROLES } from "../constants/roles";

type SessionUser = {
  id: number;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string | null;
};

type AuthContextType = {
  user: SessionUser | null;
  role: string | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<SessionUser>) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const readStoredUser = (): SessionUser | null => {
  const raw = localStorage.getItem("user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [role, setRole] = useState<string | null>(localStorage.getItem("role"));
  const [user, setUser] = useState<SessionUser | null>(readStoredUser());

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await httpClient.post("/auth/login", { email, password });

    if (!ADMIN_PANEL_ROLES.includes(data.role)) {
      throw { message: "Akun ini tidak memiliki akses ke panel admin." };
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.role);
    localStorage.setItem("user", JSON.stringify(data.user));

    setToken(data.token);
    setRole(data.role);
    setUser(data.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    setToken(null);
    setRole(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((patch: Partial<SessionUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem("user", JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, role, token, isAuthenticated: !!token, login, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
