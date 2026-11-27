import Link from "next/link";
import { Logo } from "@/components/Chrome";

export default function NotFound() {
  return (
    <div className="center" style={{ minHeight: "100vh" }}>
      <div style={{ textAlign: "center" }}>
        <Logo />
        <h1 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: 40, margin: "24px 0 8px", color: "var(--ink)" }}>
          We can&apos;t find that timeline
        </h1>
        <p style={{ marginBottom: 24 }}>It may have been unpublished, or the link is mistyped.</p>
        <Link href="/" className="btn">Go to the home page</Link>
      </div>
    </div>
  );
}
