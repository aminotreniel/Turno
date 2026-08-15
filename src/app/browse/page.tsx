"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listPublishedBusinesses } from "@/lib/booking";
import type { Business } from "@/lib/types";
import { VERTICALS } from "@/lib/types";
import { ButtonLink, Empty, Spinner, Wordmark } from "@/components/ui";

export default function Browse() {
  const [businesses, setBusinesses] = useState<Business[] | null>(null);

  useEffect(() => {
    listPublishedBusinesses()
      .then(setBusinesses)
      .catch(() => setBusinesses([]));
  }, []);

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-gutter py-5">
        <Wordmark />
        <ButtonLink href="/register" variant="ghost">
          List your shop
        </ButtonLink>
      </header>

      <main className="px-gutter pb-24 pt-8">
        <p className="eyebrow">Directory</p>
        <h1 className="mt-3 max-w-[14ch] font-display text-display">
          Shops taking bookings.
        </h1>

        {businesses === null ? (
          <Spinner label="Loading shops" />
        ) : businesses.length === 0 ? (
          <div className="mt-12 max-w-lg">
            <Empty
              title="No shops listed yet."
              action={<ButtonLink href="/register">Be the first</ButtonLink>}
            />
          </div>
        ) : (
          <ul className="mt-12 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/${b.slug}`}
                  className="block h-full bg-paper p-6 transition-colors hover:bg-surface"
                >
                  <p className="eyebrow">
                    {VERTICALS.find((v) => v.id === b.vertical)?.label ?? "Shop"}
                  </p>
                  <p className="mt-2 font-display text-2xl">{b.name}</p>
                  {b.address ? <p className="mt-2 text-sm text-muted">{b.address}</p> : null}
                  <p className="mt-4 font-mono text-xs text-moss">Book →</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
