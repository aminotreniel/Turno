"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSlugFree, signUpBusiness, slugify } from "@/lib/account";
import { VERTICALS, type Vertical } from "@/lib/types";
import { Button, ButtonLink, Field, Input, Notice, Wordmark } from "@/components/ui";

const STEPS = [
  { key: "shop", label: "Your shop", title: "Your shop." },
  { key: "contact", label: "Contact", title: "How to reach you." },
  { key: "account", label: "Account", title: "Create your account." },
] as const;

export default function Register() {
  const router = useRouter();

  const [step, setStep] = useState(0);

  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<"idle" | "checking" | "free" | "taken">("idle");
  const [vertical, setVertical] = useState<Vertical>("barbershop");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(businessName));
  }, [businessName, slugTouched]);

  useEffect(() => {
    const s = slugify(slug);
    if (s.length < 3) return setSlugState("idle");
    setSlugState("checking");
    const t = setTimeout(async () => {
      setSlugState((await isSlugFree(s)) ? "free" : "taken");
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  /** Gate leaving a step. Returns an error string, or "" when the step is good. */
  function validate(current: number): string {
    if (current === 0) {
      if (businessName.trim().length < 2) return "Add your shop name.";
      if (slugify(slug).length < 3) return "Your booking link is too short.";
      if (slugState === "taken") return "That link is taken. Try another.";
      if (slugState === "checking") return "Give the link check a second…";
    }
    if (current === 1) {
      if (ownerName.trim().length < 2) return "Add your name.";
      if (phone.trim().length < 4) return "Add a mobile number.";
    }
    if (current === 2) {
      if (!email.trim()) return "Add an email.";
      if (password.length < 6) return "Use a password of at least 6 characters.";
    }
    return "";
  }

  function next() {
    const problem = validate(step);
    if (problem) return setError(problem);
    setError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function back() {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // On the last step, Enter/submit creates the shop; earlier steps just advance.
    if (step < STEPS.length - 1) return next();

    const problem = validate(2);
    if (problem) return setError(problem);

    setError("");
    setBusy(true);
    try {
      await signUpBusiness({
        email: email.trim(),
        password,
        businessName,
        slug,
        vertical,
        ownerName,
        phone,
        address,
      });
      router.push("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        message.includes("email-already-in-use")
          ? "That email already has an account. Sign in instead."
          : message || "Couldn't create the shop. Try again."
      );
      setBusy(false);
    }
  }

  const isLast = step === STEPS.length - 1;

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-gutter py-5">
        <Wordmark />
        <Link href="/login" className="text-sm text-muted hover:text-ink">
          Sign in
        </Link>
      </header>

      <main className="mx-auto w-full max-w-xl px-gutter py-12">
        <p className="eyebrow">
          Setup · step {step + 1} of {STEPS.length}
        </p>
        <h1 className="mt-3 font-display text-display">{STEPS[step].title}</h1>

        {/* Progress */}
        <ol className="mt-6 flex gap-2" aria-hidden>
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i <= step ? "bg-moss" : "bg-line"
              }`}
            />
          ))}
        </ol>
        <p className="mt-2 font-mono text-xs text-muted">
          {STEPS.map((s, i) => (i === step ? s.label : null)).filter(Boolean)}
        </p>

        <form onSubmit={submit} className="mt-8 grid gap-6">
          {error ? <Notice tone="error">{error}</Notice> : null}

          {/* -------------------------------------------------- Step 1: Shop */}
          {step === 0 && (
            <>
              <Field label="Shop name" htmlFor="businessName">
                <Input
                  id="businessName"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Kuya Jomar Barbers"
                  autoFocus
                />
              </Field>

              <Field
                label="Your booking link"
                htmlFor="slug"
                hint={
                  slugState === "taken"
                    ? undefined
                    : "Short is better — staff will paste this in DMs all day."
                }
                error={slugState === "taken" ? "Taken. Try another." : undefined}
              >
                <div className="flex items-center gap-2">
                  <span className="shrink-0 font-mono text-sm text-muted">turno.ph/</span>
                  <Input
                    id="slug"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="kuyajomar"
                  />
                  {slugState === "free" ? (
                    <span className="shrink-0 font-mono text-xs text-moss">free</span>
                  ) : slugState === "checking" ? (
                    <span className="shrink-0 font-mono text-xs text-muted">…</span>
                  ) : null}
                </div>
              </Field>

              <Field label="What kind of shop">
                <div className="flex flex-wrap gap-2">
                  {VERTICALS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVertical(v.id)}
                      aria-pressed={vertical === v.id}
                      className={`min-h-[44px] rounded-sm border px-4 text-sm transition-colors ${
                        vertical === v.id
                          ? "border-ink bg-ink text-paper"
                          : "border-line hover:border-ink/40"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </Field>
            </>
          )}

          {/* ----------------------------------------------- Step 2: Contact */}
          {step === 1 && (
            <>
              <Field
                label="Your name"
                htmlFor="ownerName"
                hint="Added as the first staff member — you can add more later."
              >
                <Input
                  id="ownerName"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Jomar Reyes"
                  autoFocus
                />
              </Field>

              <Field label="Shop mobile number" htmlFor="phone">
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0917 123 4567"
                />
              </Field>

              <Field label="Address" htmlFor="address" hint="Optional — helps customers find you.">
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Unit 3, Mango Ave, Cebu City"
                />
              </Field>
            </>
          )}

          {/* ----------------------------------------------- Step 3: Account */}
          {step === 2 && (
            <>
              <Field label="Email" htmlFor="email" hint="How you sign in.">
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </Field>

              <Field label="Password" htmlFor="password" hint="At least 6 characters.">
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>

              <p className="text-sm text-muted">
                Nothing is public until you&rsquo;re happy with it — we add starter
                services and hours you can edit after.
              </p>
            </>
          )}

          {/* --------------------------------------------------------- Nav */}
          <div className="mt-2 flex items-center justify-between gap-3">
            {step > 0 ? (
              <Button type="button" variant="ghost" size="lg" onClick={back} disabled={busy}>
                Back
              </Button>
            ) : (
              <ButtonLink href="/" variant="ghost" size="lg">
                Cancel
              </ButtonLink>
            )}

            <Button type="submit" size="lg" disabled={busy}>
              {isLast ? (busy ? "Creating your shop…" : "Create shop") : "Continue"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
