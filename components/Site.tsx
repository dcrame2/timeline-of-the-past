import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "./Chrome";
import { useSession } from "@/lib/useSession";

const LINKS = [
  { href: "/example", label: "Example" },
  { href: "/#templates", label: "Templates" },
  { href: "/#how", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

/** Header for the public marketing pages. */
export function SiteHeader() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`site-nav${scrolled ? " scrolled" : ""}${open ? " open" : ""}`}>
      <div className="in">
        <Logo />
        <nav className="links" onClick={() => setOpen(false)}>
          {LINKS.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
        </nav>
        <div className="acts">
          {session ? (
            <Link href="/dashboard" className="btn sm">Your timelines</Link>
          ) : (
            <>
              <Link href="/login" className="signin">Sign in</Link>
              <Link href="/login?mode=signup" className="btn sm">Start a timeline</Link>
            </>
          )}
          <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="in">
        <div className="brand">
          <Logo />
          <p>Their whole story, on one beautiful page. Made for families, friends, and the people worth remembering.</p>
        </div>
        <div>
          <h6>Product</h6>
          <Link href="/example">Example timeline</Link>
          <Link href="/#templates">Templates</Link>
          <Link href="/#pricing">Pricing</Link>
          <Link href="/#faq">FAQ</Link>
        </div>
        <div>
          <h6>Made for</h6>
          <Link href="/#made-for">Grandparents</Link>
          <Link href="/#made-for">New babies</Link>
          <Link href="/#made-for">Pets</Link>
          <Link href="/#made-for">Remembrance</Link>
        </div>
        <div>
          <h6>Account</h6>
          <Link href="/login">Sign in</Link>
          <Link href="/login?mode=signup">Create an account</Link>
          <Link href="/dashboard">Your timelines</Link>
        </div>
      </div>
      <div className="fine">
        <span>© {new Date().getFullYear()} Timeline That</span>
        <span>Sample photos from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a></span>
      </div>
    </footer>
  );
}
