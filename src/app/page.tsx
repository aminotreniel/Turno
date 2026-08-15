"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { listPublishedBusinesses } from "@/lib/booking";
import type { Business, Vertical } from "@/lib/types";
import { VERTICALS } from "@/lib/types";
import { ButtonLink, Empty, Spinner, Wordmark } from "@/components/ui";

/* On-brand gradient tiles stand in for photos — the free tier has no image
   storage, so each shop gets a deterministic graphite→moss wash and a monogram
   instead of an upload. */
const TILES = [
  "linear-gradient(150deg, #16190f 0%, #2c4933 100%)",
  "linear-gradient(150deg, #2c4933 0%, #3b6144 100%)",
  "linear-gradient(150deg, #16190f 0%, #55594f 100%)",
  "linear-gradient(150deg, #3b6144 0%, #16190f 100%)",
  "linear-gradient(150deg, #55594f 0%, #2c4933 100%)",
];

function tileFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TILES[h % TILES.length];
}

function verticalLabel(v: Vertical) {
  return VERTICALS.find((x) => x.id === v)?.label ?? "Shop";
}

export default function Home() {
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Vertical | "all">("all");

  useEffect(() => {
    listPublishedBusinesses()
      .then(setBusinesses)
      .catch(() => setBusinesses([]));
  }, []);

  const results = useMemo(() => {
    if (!businesses) return [];
    const needle = q.trim().toLowerCase();
    return businesses.filter((b) => {
      if (cat !== "all" && b.vertical !== cat) return false;
      if (!needle) return true;
      const hay = [
        b.name,
        b.address ?? "",
        b.about ?? "",
        verticalLabel(b.vertical),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [businesses, q, cat]);

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-gutter py-5">
        <Wordmark />
        <nav className="flex items-center gap-4 text-sm sm:gap-5">
          <Link href="/login" className="text-muted hover:text-ink">
            Sign in
          </Link>
          <ButtonLink href="/register">List your shop</ButtonLink>
        </nav>
      </header>

      {/* Hero — customer-first. Find a shop, then book. */}
      <section className="px-gutter pb-10 pt-10 text-center md:pt-16">
        <h1 className="mx-auto max-w-[16ch] font-display text-display font-semibold">
          Find a shop, <span className="text-moss">book your slot.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
          Browse barbershops, salons and clinics — check what&rsquo;s open and
          book your next slot in a few taps.
        </p>

        {/* Search */}
        <div className="relative mx-auto mt-8 max-w-2xl">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            aria-label="Search shops by name, location, or type"
            placeholder="Search by name, location, or type…"
            className="min-h-[56px] w-full rounded-lg border border-line bg-paper pl-12 pr-4 text-[16px] text-ink placeholder:text-muted/60 focus:border-moss"
          />
        </div>

        {/* Category chips */}
        <div className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-center gap-2">
          <Chip active={cat === "all"} onClick={() => setCat("all")}>
            All
          </Chip>
          {VERTICALS.map((v) => (
            <Chip key={v.id} active={cat === v.id} onClick={() => setCat(v.id)}>
              {v.label}
            </Chip>
          ))}
        </div>
      </section>

      {/* Results */}
      <main className="px-gutter pb-24">
        {businesses === null ? (
          <Spinner label="Loading shops" />
        ) : businesses.length === 0 ? (
          <div className="mx-auto mt-6 max-w-lg">
            <Empty
              title="No shops listed yet."
              action={<ButtonLink href="/register">Be the first</ButtonLink>}
            />
          </div>
        ) : (
          <>
            <p className="eyebrow mb-6">
              {results.length} {results.length === 1 ? "shop" : "shops"} found
            </p>

            {results.length === 0 ? (
              <div className="mx-auto max-w-lg">
                <Empty title="No shops match your search." />
              </div>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {results.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/${b.slug}`}
                      className="group block overflow-hidden rounded-lg border border-line transition-shadow hover:shadow-[0_8px_28px_-12px_rgba(22,25,15,0.45)]"
                    >
                      <div
                        className="relative flex aspect-[5/4] flex-col justify-end p-5"
                        style={{ backgroundImage: tileFor(b.id || b.slug) }}
                      >
                        <span
                          aria-hidden
                          className="absolute right-4 top-3 font-display text-[5rem] leading-none text-paper/10 transition-transform duration-300 group-hover:scale-105"
                        >
                          {b.name.trim().charAt(0).toUpperCase() || "T"}
                        </span>
                        <p className="relative font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-paper/70">
                          {verticalLabel(b.vertical)}
                        </p>
                        <p className="relative mt-1 font-display text-2xl leading-tight text-paper">
                          {b.name}
                        </p>
                        {b.address ? (
                          <p className="relative mt-1 text-sm text-paper/75">{b.address}</p>
                        ) : null}
                        <p className="relative mt-3 font-mono text-xs text-zest">Book →</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      {/* Secondary: the business-facing entry point, kept but not the focus. */}
      <section className="rule px-gutter py-16">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <p className="eyebrow">Own a shop?</p>
            <h2 className="mt-2 font-display text-3xl">
              Put your chair on the map.
            </h2>
            <p className="mt-2 text-muted">
              List your barbershop, salon or clinic and let customers book you
              from one link. Free while you&rsquo;re setting up.
            </p>
          </div>
          <ButtonLink href="/register" size="lg">
            List your shop
          </ButtonLink>
        </div>
      </section>

      <footer className="rule flex flex-wrap items-center justify-between gap-4 px-gutter py-8 text-sm text-muted">
        <Wordmark className="text-ink" />
        <p>Made in Cebu.</p>
      </footer>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[38px] rounded-full border px-4 text-sm transition-colors ${
        active
          ? "border-ink bg-ink text-paper"
          : "border-line text-muted hover:border-ink hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
