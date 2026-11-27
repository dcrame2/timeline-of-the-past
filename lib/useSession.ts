import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** undefined while loading, null when signed out. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

/** For signed-in pages: sends visitors to /login and returns the session once known. */
export function useRequireSession(): Session | null {
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session === null) router.replace(`/login?next=${encodeURIComponent(router.asPath)}`);
  }, [session, router]);
  return session ?? null;
}
