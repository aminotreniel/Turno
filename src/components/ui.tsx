"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/* ------------------------------------------------------------------ button */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "quiet";
  size?: "md" | "lg";
};

const base =
  "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 ease-turno disabled:opacity-40 disabled:cursor-not-allowed";

const variants = {
  primary: "bg-moss text-paper hover:bg-moss-hi",
  ghost: "border border-ink/25 text-ink hover:border-ink hover:bg-ink/[0.04]",
  quiet: "text-muted hover:text-ink underline underline-offset-4 decoration-line",
};

const sizes = {
  // 44px+ touch targets everywhere
  md: "min-h-[44px] px-4 text-sm rounded",
  lg: "min-h-[52px] px-6 text-base rounded",
};

export function Button({ variant = "primary", size = "md", className = "", ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={`${base} ${variants[variant]} ${variant === "quiet" ? "" : sizes[size]} ${className}`}
    />
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------- field */

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="eyebrow">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`min-h-[46px] w-full rounded border border-line bg-paper px-3 text-[16px] text-ink placeholder:text-muted/60 focus:border-moss ${className}`}
    />
  );
}

export function Textarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>
) {
  const { className = "", ...rest } = props;
  return (
    <textarea
      {...rest}
      className={`min-h-[92px] w-full rounded border border-line bg-paper p-3 text-[16px] text-ink placeholder:text-muted/60 focus:border-moss ${className}`}
    />
  );
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", ...rest } = props;
  return (
    <select
      {...rest}
      className={`min-h-[46px] w-full rounded border border-line bg-paper px-3 text-[16px] text-ink focus:border-moss ${className}`}
    />
  );
}

/* -------------------------------------------------------------- feedback */

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "error";
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`rounded border px-3 py-2.5 text-sm ${
        tone === "error"
          ? "border-danger/35 bg-danger/[0.06] text-danger"
          : "border-line bg-surface text-muted"
      }`}
    >
      {children}
    </p>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <p className="eyebrow py-8 text-center" role="status">
      {label}…
    </p>
  );
}

export function Empty({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="rounded border border-dashed border-line px-5 py-10 text-center">
      <p className="font-display text-xl">{title}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------- mark */

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`font-display text-[1.4rem] leading-none tracking-tight ${className}`}>
      Turno<span className="text-moss">.</span>
    </Link>
  );
}
