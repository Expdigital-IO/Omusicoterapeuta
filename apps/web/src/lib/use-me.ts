"use client";
import { useEffect, useState } from "react";
import { api, type User } from "./api";

export function useMe() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const load = () => api<{ user: User }>("/auth/me").then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    void load();
    window.addEventListener("omt:auth", load);
    return () => window.removeEventListener("omt:auth", load);
  }, []);
  return { user, loading, setUser };
}
