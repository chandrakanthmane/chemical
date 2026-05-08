import { create } from "zustand";

export type UserRole = "Desk Auditor" | "Senior Auditor" | "Admin";

interface AuthState {
  isAuthenticated: boolean;
  email: string | null;
  name: string;
  role: UserRole;
  signIn: (email: string, role: UserRole) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  email: null,
  name: "Amol",
  role: "Desk Auditor",
  signIn: (email, role) => set({ isAuthenticated: true, email, role }),
  signOut: () => set({ isAuthenticated: false, email: null }),
}));

export function roleBadge(role: UserRole): { label: string; className: string } {
  switch (role) {
    case "Desk Auditor":
      return { label: "MAKER", className: "bg-blue-600 text-white" };
    case "Senior Auditor":
      return { label: "CHECKER", className: "bg-green-600 text-white" };
    case "Admin":
      return { label: "ADMIN", className: "bg-gray-500 text-white" };
  }
}
