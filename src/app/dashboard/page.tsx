"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  cancelAppointment,
  listAppointments,
  setAppointmentStatus,
} from "@/lib/booking";
import type { Appointment } from "@/lib/types";
import {
  addDays,
  type DayKey,
  instantToZoned,
  peso,
  prettyDate,
  prettyTime,
  todayIn,
  zonedToInstant,
} from "@/lib/time";
import { Button, Empty, Notice, Spinner } from "@/components/ui";

export default function DashboardHome() {
  const { business } = useAuth();
  const [day, setDay] = useState<DayKey | null>(null);
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (business && !day) setDay(todayIn(business.timezone));
  }, [business, day]);

  const load = useCallback(async () => {
    if (!business || !day) return;
    setAppointments(null);
    const from = zonedToInstant(business.timezone, day.year, day.month, day.day, 0, 0);
    const to = new Date(from.getTime() + 24 * 60 * 60_000);
    try {
      setAppointments(await listAppointments(business.id, from, to));
    } catch {
      setError("Couldn't load the day. Refresh to try again.");
      setAppointments([]);
    }
  }, [business, day]);

  useEffect(() => {
    load();
  }, [load]);

  if (!business) {
    return (
      <Empty title="No shop is linked to this account yet." />
    );
  }
  if (!day) return <Spinner />;

  const live = (appointments ?? []).filter((a) => a.status !== "cancelled");
  const takings = live
    .filter((a) => a.status !== "no_show")
    .reduce((sum, a) => sum + (a.price || 0), 0);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{business.name}</p>
          <h1 className="mt-2 font-display text-title">{prettyDate(day, { withYear: true })}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setDay(addDays(day, -1))}>
            ← Prev
          </Button>
          <Button variant="ghost" onClick={() => setDay(todayIn(business.timezone))}>
            Today
          </Button>
          <Button variant="ghost" onClick={() => setDay(addDays(day, 1))}>
            Next →
          </Button>
        </div>
      </div>

      <div className="mt-8 flex gap-10 border-y border-line py-4">
        <div>
          <p className="eyebrow">Booked</p>
          <p className="mt-1 font-mono text-2xl">{live.length}</p>
        </div>
        <div>
          <p className="eyebrow">Expected</p>
          <p className="mt-1 font-mono text-2xl">{peso(takings)}</p>
        </div>
      </div>

      {error ? (
        <div className="mt-6">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}

      <div className="mt-8">
        {appointments === null ? (
          <Spinner label="Loading the day" />
        ) : appointments.length === 0 ? (
          <Empty title="Nothing booked for this day." />
        ) : (
          <ul className="grid gap-px overflow-hidden rounded border border-line bg-line">
            {appointments.map((a) => {
              const z = instantToZoned(business.timezone, a.startAt.toDate());
              const cancelled = a.status === "cancelled";
              return (
                <li
                  key={a.id}
                  className={`bg-paper p-5 ${cancelled ? "opacity-45" : ""}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-lg">
                        {prettyTime(z.hour * 60 + z.minute)}
                      </span>
                      <div>
                        <p className="font-display text-xl">
                          {a.customerName}
                          {cancelled ? " · cancelled" : ""}
                        </p>
                        <p className="text-sm text-muted">
                          {a.serviceName} · {a.staffName} · {a.durationMin} min
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <a
                        href={`tel:${a.customerPhone}`}
                        className="font-mono text-sm underline underline-offset-4"
                      >
                        {a.customerPhone}
                      </a>
                      <p className="font-mono text-xs text-muted">
                        {peso(a.price)} · {a.code}
                      </p>
                    </div>
                  </div>

                  {a.note ? (
                    <p className="mt-3 border-l-2 border-line pl-3 text-sm text-muted">
                      {a.note}
                    </p>
                  ) : null}

                  {!cancelled ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        onClick={async () => {
                          await setAppointmentStatus(business.id, a.id, "completed");
                          load();
                        }}
                      >
                        Mark done
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={async () => {
                          await setAppointmentStatus(business.id, a.id, "no_show");
                          load();
                        }}
                      >
                        No-show
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={async () => {
                          if (!confirm(`Cancel ${a.customerName}'s booking and free the slot?`))
                            return;
                          await cancelAppointment(business, a);
                          load();
                        }}
                      >
                        Cancel
                      </Button>
                      {a.status !== "confirmed" ? (
                        <span className="self-center font-mono text-xs text-muted">
                          {a.status === "completed" ? "DONE" : "NO SHOW"}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
