import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/Chrome";
import { supabase } from "@/lib/supabase";

type Mode = "signin" | "signup" | "forgot" | "newpass";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const next = typeof router.query.next === "string" && router.query.next.startsWith("/") ? router.query.next : "/dashboard";

  useEffect(() => {
    if (router.query.mode === "signup") setMode("signup");
  }, [router.query.mode]);

  useEffect(() => {
    // A password-reset link lands here signed in with a recovery event.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("newpass");
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session && !window.location.hash.includes("type=recovery")) router.replace(next);
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(""); setNotice(""); setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name }, emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        if (data.session) router.replace(next);
        else setNotice("Check your email for a link to confirm your account.");
      } else if (mode === "forgot") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
        });
        if (!res.ok) throw new Error("Couldn't send the reset email. Please try again.");
        setNotice("If that email has an account, a reset link is on its way.");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        router.replace("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const heading = { signin: "Welcome back", signup: "Start your first timeline", forgot: "Reset your password", newpass: "Choose a new password" }[mode];
  const action = { signin: "Sign in", signup: "Create account", forgot: "Send reset link", newpass: "Save password" }[mode];

  return (
    <>
      <Head><title>{`${action} · Timeline That`}</title></Head>
      <form className="auth" onSubmit={submit}>
        <Logo />
        <h1>{heading}</h1>
        {mode === "signup" && <p>Your first timeline is free. No card needed.</p>}
        {mode === "signup" && (
          <><label htmlFor="name">Your name</label>
          <input id="name" className="inp" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></>
        )}
        {mode !== "newpass" && (
          <><label htmlFor="email">Email</label>
          <input id="email" className="inp" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></>
        )}
        {mode !== "forgot" && (
          <><label htmlFor="password">{mode === "newpass" ? "New password" : "Password"}</label>
          <input id="password" className="inp" type="password" required minLength={8} value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} /></>
        )}
        {error && <div className="msg" role="alert">{error}</div>}
        {notice && <div className="msg ok">{notice}</div>}
        <button className="btn" disabled={busy}>{busy ? "One moment…" : action}</button>
        <p className="alt">
          {mode === "signin" && <>New here? <button type="button" onClick={() => setMode("signup")}>Create an account</button><br />
            <button type="button" onClick={() => setMode("forgot")}>Forgot your password?</button></>}
          {mode === "signup" && <>Already have an account? <button type="button" onClick={() => setMode("signin")}>Sign in</button></>}
          {mode === "forgot" && <button type="button" onClick={() => setMode("signin")}>Back to sign in</button>}
        </p>
      </form>
    </>
  );
}
