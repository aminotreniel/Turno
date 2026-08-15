"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  createBooking,
  getAvailability,
  getBusinessBySlug,
  listServices,
  listStaff,
  SlotTakenError,
} from "@/lib/booking";
import { groupByPeriod, type Slot } from "@/lib/availability";
import type { Business, Service, Staff } from "@/lib/types";
import {
  addDays,
  dayOfWeek,
  type DayKey,
  prettyDate,
  prettyTime,
  peso,
  todayIn,
} from "@/lib/time";
import { Button, Field, Input, Notice, Spinner, Textarea, Wordmark } from "@/components/ui";

type Step = 1 | 2 | 3 | 4 | 5;
const ANY = "any";

/* ---------------------------------------------------------- calendar utils */

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const asNum = (d: DayKey) => d.year * 10000 + d.month * 100 + d.day;
const sameDay = (a: DayKey, b: DayKey) =>
  a.year === b.year && a.month === b.month && a.day === b.day;
const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const monthLabel = (year: number, month: number) =>
  new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-PH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export default function BookingFlow({ slug }: { slug: string }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [step, setStep] = useState<Step>(1);
  const [service, setService] = useState<Service | null>(null);
  const [staffId, setStaffId] = useState<string>(ANY);
  const [day, setDay] = useState<DayKey | null>(null);
  const [cal, setCal] = useState<{ year: number; month: number } | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [chosen, setChosen] = useState<Slot | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<{ code: string; staffName: string } | null>(
    null
  );

  useEffect(() => {
    (async () => {
      const b = await getBusinessBySlug(slug);
      if (!b || !b.published) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const [s, st] = await Promise.all([listServices(b.id), listStaff(b.id)]);
      setBusiness(b);
      setServices(s);
      setStaff(st);
      const t = todayIn(b.timezone);
      setDay(t);
      setCal({ year: t.year, month: t.month });
      setLoading(false);
    })();
  }, [slug]);

  const days = useMemo(() => {
    if (!business) return [];
    const start = todayIn(business.timezone);
    return Array.from({ length: business.horizonDays || 14 }, (_, i) => addDays(start, i));
  }, [business]);

  const loadSlots = useCallback(async () => {
    if (!business || !service || !day) return;
    setSlots(null);
    const found = await getAvailability({
      business,
      service,
      staff,
      day,
      staffId: staffId === ANY ? undefined : staffId,
    });
    setSlots(found);
  }, [business, service, staff, day, staffId]);

  useEffect(() => {
    if (step === 3) loadSlots();
  }, [step, loadSlots]);

  async function submit() {
    if (!business || !service || !day || !chosen) return;
    setError("");

    if (name.trim().length < 2) return setError("Enter the name for the booking.");
    const cleaned = phone.replace(/[^\d+]/g, "");
    if (cleaned.length < 10) return setError("Enter a mobile number we can text you on.");

    const assignedId = staffId === ANY ? chosen.staffIds[0] : staffId;
    const assigned = staff.find((s) => s.id === assignedId);
    if (!assigned) return setError("That staff member is no longer available.");

    setSubmitting(true);
    try {
      const { code } = await createBooking({
        business,
        service,
        staff: assigned,
        day,
        startMin: chosen.minutes,
        customerName: name,
        customerPhone: cleaned,
        note,
      });
      setConfirmation({ code, staffName: assigned.name });
      setStep(5);
    } catch (e) {
      if (e instanceof SlotTakenError) {
        setError(e.message);
        setChosen(null);
        setStep(3);
        loadSlots();
      } else {
        setError("Couldn't save the booking. Check your connection and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  /** Month-grid date picker, gated to the shop's booking window. */
  function renderCalendar() {
    if (!business || !day || !cal || days.length === 0) return null;
    const first = days[0];
    const last = days[days.length - 1];
    const minN = asNum(first);
    const maxN = asNum(last);
    const today = todayIn(business.timezone);

    const lead = dayOfWeek({ year: cal.year, month: cal.month, day: 1 }); // 0 = Sun
    const dim = daysInMonth(cal.year, cal.month);
    const cells: (number | null)[] = [
      ...Array(lead).fill(null),
      ...Array.from({ length: dim }, (_, i) => i + 1),
    ];

    const curIdx = cal.year * 12 + cal.month;
    const minIdx = first.year * 12 + first.month;
    const maxIdx = last.year * 12 + last.month;

    const gotoPrev = () =>
      setCal(cal.month === 1 ? { year: cal.year - 1, month: 12 } : { year: cal.year, month: cal.month - 1 });
    const gotoNext = () =>
      setCal(cal.month === 12 ? { year: cal.year + 1, month: 1 } : { year: cal.year, month: cal.month + 1 });

    return (
      <div className="mt-8 max-w-sm rounded border border-line p-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={gotoPrev}
            disabled={curIdx <= minIdx}
            aria-label="Previous month"
            className="flex h-10 w-10 items-center justify-center rounded-sm border border-line text-lg hover:border-ink/40 disabled:opacity-30 disabled:hover:border-line"
          >
            ‹
          </button>
          <p className="font-display text-lg">{monthLabel(cal.year, cal.month)}</p>
          <button
            type="button"
            onClick={gotoNext}
            disabled={curIdx >= maxIdx}
            aria-label="Next month"
            className="flex h-10 w-10 items-center justify-center rounded-sm border border-line text-lg hover:border-ink/40 disabled:opacity-30 disabled:hover:border-line"
          >
            ›
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1">
          {WEEKDAY_HEADERS.map((w) => (
            <div
              key={w}
              className="pb-1 text-center font-mono text-[0.625rem] uppercase tracking-widest text-muted"
            >
              {w}
            </div>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <div key={`blank-${i}`} />;
            const cur: DayKey = { year: cal.year, month: cal.month, day: d };
            const n = asNum(cur);
            const bookable = n >= minN && n <= maxN;
            const selected = sameDay(cur, day);
            const isToday = sameDay(cur, today);
            return (
              <button
                key={d}
                type="button"
                disabled={!bookable}
                onClick={() => {
                  setDay(cur);
                  setChosen(null);
                }}
                aria-pressed={selected}
                aria-label={prettyDate(cur)}
                className={`relative flex aspect-square items-center justify-center rounded-sm font-mono text-sm transition-colors ${
                  selected
                    ? "bg-ink text-paper"
                    : bookable
                      ? "text-ink hover:bg-surface"
                      : "cursor-default text-muted/30"
                }`}
              >
                {d}
                {isToday && !selected ? (
                  <span className="absolute bottom-1 h-1 w-1 rounded-full bg-moss" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (loading) return <Spinner label="Opening the shop" />;

  if (notFound || !business) {
    return (
      <main className="mx-auto max-w-xl px-gutter py-24 text-center">
        <h1 className="font-display text-display">No shop here.</h1>
        <p className="mt-4 text-muted">
          This link doesn&rsquo;t belong to a shop that&rsquo;s taking bookings.
        </p>
        <Link href="/" className="mt-6 inline-block underline underline-offset-4">
          Browse shops
        </Link>
      </main>
    );
  }

  const stepLabels = ["Service", "Who", "When", "Details"];

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-gutter py-5">
        <Wordmark />
        <p className="font-mono text-xs text-muted">{business.phone}</p>
      </header>

      {/* Type behind panel: the shop's name is the backdrop, the booking is the subject. */}
      <div className="relative px-gutter pt-4">
        <h1
          className="pointer-events-none select-none font-display text-mega font-semibold text-ink/[0.09]"
          aria-hidden
        >
          {business.name}
        </h1>
        <div className="-mt-[0.42em]">
          <p className="eyebrow">Book an appointment</p>
          <h2 className="mt-2 font-display text-title max-w-[18ch]">{business.name}</h2>
          {business.address ? (
            <p className="mt-2 max-w-md text-muted">{business.address}</p>
          ) : null}
        </div>
      </div>

      <main className="mx-auto w-full max-w-3xl px-gutter pb-28 pt-12">
        {step < 5 ? (
          <ol className="mb-10 flex flex-wrap gap-x-6 gap-y-2">
            {stepLabels.map((label, i) => {
              const n = (i + 1) as Step;
              const done = n < step;
              return (
                <li key={label} className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs ${n === step ? "text-moss" : "text-muted/60"}`}
                  >
                    0{n}
                  </span>
                  {done ? (
                    <button
                      onClick={() => setStep(n)}
                      className="text-sm underline underline-offset-4 decoration-line hover:decoration-ink"
                    >
                      {label}
                    </button>
                  ) : (
                    <span
                      className={`text-sm ${n === step ? "font-medium text-ink" : "text-muted/60"}`}
                    >
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        ) : null}

        {error ? (
          <div className="mb-6">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : null}

        {/* 01 — service */}
        {step === 1 ? (
          <section>
            <h3 className="font-display text-title">What are you coming in for?</h3>
            {services.length === 0 ? (
              <p className="mt-6 text-muted">
                This shop hasn&rsquo;t listed any services yet.
              </p>
            ) : (
              <ul className="mt-8 grid gap-px overflow-hidden rounded border border-line bg-line">
                {services.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => {
                        setService(s);
                        setStaffId(ANY);
                        setChosen(null);
                        setStep(2);
                      }}
                      className="flex w-full items-baseline justify-between gap-4 bg-paper px-4 py-5 text-left transition-colors hover:bg-surface"
                    >
                      <span>
                        <span className="font-display text-xl">{s.name}</span>
                        {s.description ? (
                          <span className="mt-1 block text-sm text-muted">{s.description}</span>
                        ) : null}
                        <span className="mt-1 block font-mono text-xs text-muted">
                          {s.durationMin} min
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-sm">{peso(s.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {/* 02 — staff */}
        {step === 2 && service ? (
          <section>
            <h3 className="font-display text-title">Anyone in particular?</h3>
            <ul className="mt-8 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2">
              <li className="sm:col-span-2">
                <button
                  onClick={() => {
                    setStaffId(ANY);
                    setChosen(null);
                    setStep(3);
                  }}
                  className="w-full bg-paper px-4 py-5 text-left transition-colors hover:bg-surface"
                >
                  <span className="font-display text-xl">First one free</span>
                  <span className="mt-1 block text-sm text-muted">
                    Usually gets you an earlier slot.
                  </span>
                </button>
              </li>
              {staff
                .filter(
                  (m) => service.staffIds.length === 0 || service.staffIds.includes(m.id)
                )
                .map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => {
                        setStaffId(m.id);
                        setChosen(null);
                        setStep(3);
                      }}
                      className="w-full bg-paper px-4 py-5 text-left transition-colors hover:bg-surface"
                    >
                      <span className="font-display text-xl">{m.name}</span>
                      {m.role ? (
                        <span className="mt-1 block text-sm text-muted">{m.role}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        {/* 03 — day and time */}
        {step === 3 && service && day ? (
          <section>
            <h3 className="font-display text-title">Pick a time.</h3>

            {renderCalendar()}

            <p className="mt-6 font-mono text-sm text-muted">
              {prettyDate(day, { withYear: true })}
            </p>

            <div className="mt-4">
              {slots === null ? (
                <Spinner label="Checking the calendar" />
              ) : slots.length === 0 ? (
                <div className="rounded border border-dashed border-line px-5 py-10 text-center">
                  <p className="font-display text-xl">Fully booked this day.</p>
                  <p className="mt-2 text-sm text-muted">Try another day on the calendar.</p>
                </div>
              ) : (
                <div className="grid gap-8">
                  {groupByPeriod(slots).map((group) => (
                    <div key={group.label}>
                      <p className="eyebrow">{group.label}</p>
                      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
                        {group.slots.map((slot) => {
                          const on = chosen?.minutes === slot.minutes;
                          return (
                            <button
                              key={slot.minutes}
                              onClick={() => setChosen(slot)}
                              aria-pressed={on}
                              data-on={on}
                              className={`swipe min-h-[46px] rounded-sm border font-mono text-sm transition-colors ${
                                on ? "border-ink font-medium" : "border-line hover:border-ink/40"
                              }`}
                            >
                              {prettyTime(slot.minutes)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {chosen ? (
              <div className="mt-10">
                <Button size="lg" onClick={() => setStep(4)}>
                  Continue with {prettyTime(chosen.minutes)}
                </Button>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 04 — details */}
        {step === 4 && service && day && chosen ? (
          <section>
            <h3 className="font-display text-title">Last thing.</h3>

            <dl className="mt-8 grid gap-2 rounded border border-line bg-surface p-5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Service</dt>
                <dd className="text-right">{service.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">When</dt>
                <dd className="text-right font-mono">
                  {prettyDate(day)} · {prettyTime(chosen.minutes)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">With</dt>
                <dd className="text-right">
                  {staffId === ANY
                    ? staff.find((s) => s.id === chosen.staffIds[0])?.name ?? "Next available"
                    : staff.find((s) => s.id === staffId)?.name}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-2">
                <dt className="text-muted">Pay at the shop</dt>
                <dd className="text-right font-mono">{peso(service.price)}</dd>
              </div>
            </dl>

            <div className="mt-8 grid gap-5">
              <Field label="Name" htmlFor="name">
                <Input
                  id="name"
                  value={name}
                  autoComplete="name"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                />
              </Field>
              <Field label="Mobile number" htmlFor="phone" hint="We text your reminder here.">
                <Input
                  id="phone"
                  value={phone}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0917 123 4567"
                />
              </Field>
              <Field label="Anything they should know?" htmlFor="note">
                <Textarea
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional"
                />
              </Field>
            </div>

            <div className="mt-8 flex items-center gap-4">
              <Button size="lg" onClick={submit} disabled={submitting}>
                {submitting ? "Booking…" : "Confirm booking"}
              </Button>
              <button
                onClick={() => setStep(3)}
                className="text-sm text-muted underline underline-offset-4 hover:text-ink"
              >
                Change time
              </button>
            </div>
            <p className="mt-4 text-sm text-muted">
              No account needed. We only use your number for this booking.
            </p>
          </section>
        ) : null}

        {/* 05 — done */}
        {step === 5 && confirmation && service && day && chosen ? (
          <section className="text-center">
            <p className="eyebrow">Booked</p>
            <h3 className="mt-3 font-display text-display">{prettyTime(chosen.minutes)}</h3>
            <p className="mt-2 text-lg">
              {prettyDate(day, { withYear: true })} with {confirmation.staffName}
            </p>
            <p className="mx-auto mt-8 max-w-sm text-muted">
              Screenshot this. Your reference is{" "}
              <span className="font-mono text-ink">{confirmation.code}</span>. Text{" "}
              {business.phone || "the shop"} if you need to move it.
            </p>
            <div className="mt-10">
              <Link
                href={`/${business.slug}`}
                className="text-sm underline underline-offset-4"
                onClick={() => {
                  setStep(1);
                  setService(null);
                  setChosen(null);
                  setConfirmation(null);
                  setName("");
                  setPhone("");
                  setNote("");
                }}
              >
                Book another appointment
              </Link>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
