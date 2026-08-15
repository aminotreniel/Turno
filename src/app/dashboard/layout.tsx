"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Spinner, Wordmark } from "@/components/ui";

const NAV = [
  { href: "/dashboard", label: "Today" },
  { href: "/dashboard/services", label: "Services" },
  { href: "/dashboard/staff", label: "Staff" },
  { href: "/dashboard/settings", label: "Settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, business, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) return <Spinner label="Checking your session" />;

  return (
    <div className="min-h-screen">
      <header className="rule flex flex-wrap items-center justify-between gap-4 border-b px-gutter py-4">
        <div className="flex items-baseline gap-4">
          <Wordmark />
          {business ? (
            <Link
              href={`/${business.slug}`}
              className="font-mono text-xs text-muted underline underline-offset-4 hover:text-ink"
            >
              /{business.slug}
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-5">
          <nav className="flex gap-4 text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  pathname === item.href
                    ? "font-medium text-ink"
                    : "text-muted hover:text-ink"
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <button
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="px-gutter py-10">{children}</main>
    </div>
  );
}
