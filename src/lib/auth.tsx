"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { auth } from "./firebase";
import { getBusinessByOwner } from "./booking";
import type { Business } from "./types";

type AuthState = {
  user: User | null;
  business: Business | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState>({
  user: null,
  business: null,
  loading: true,
  refresh: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setBusiness(u ? await getBusinessByOwner(u.uid) : null);
      setLoading(false);
    });
  }, []);

  async function refresh() {
    if (auth.currentUser) setBusiness(await getBusinessByOwner(auth.currentUser.uid));
  }

  return (
    <Ctx.Provider
      value={{ user, business, loading, refresh, signOut: () => fbSignOut(auth) }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
