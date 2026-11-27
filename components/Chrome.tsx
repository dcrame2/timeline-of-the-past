import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo">
      timeline<i>that</i>
    </Link>
  );
}

/** Top bar for signed-in pages. */
export function AppBar({ children, credits }: { children?: ReactNode; credits?: number | null }) {
  const router = useRouter();
  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };
  return (
    <div className="topbar">
      <Logo href="/dashboard" />
      {children}
      <nav>
        {typeof credits === "number" && credits > 0 && (
          <Link href="/billing" className="pill credits">
            {credits} {credits === 1 ? "credit" : "credits"}
          </Link>
        )}
        <Link href="/dashboard" className="desk-only">Timelines</Link>
        <Link href="/billing" className="desk-only">Buy credits</Link>
        <button onClick={signOut} className="desk-only">Sign out</button>
        <details className="amenu">
          <summary aria-label="Menu"><span /><span /><span /></summary>
          <div>
            <Link href="/dashboard">Your timelines</Link>
            <Link href="/billing">Buy credits</Link>
            <button onClick={signOut}>Sign out</button>
          </div>
        </details>
      </nav>
    </div>
  );
}
