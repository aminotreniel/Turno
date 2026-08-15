"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button, Field, Input, Notice, Wordmark } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.push("/dashboard");
    } catch {
      setError("That email and password don't match an account.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="px-gutter py-5">
        <Wordmark />
      </header>
      <main className="mx-auto w-full max-w-sm px-gutter py-16">
        <h1 className="font-display text-title">Sign in</h1>
        <form onSubmit={submit} className="mt-8 grid gap-5">
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="mt-8 text-sm text-muted">
          No shop yet?{" "}
          <Link href="/register" className="text-ink underline underline-offset-4">
            Set one up
          </Link>
        </p>
      </main>
    </div>
  );
}
