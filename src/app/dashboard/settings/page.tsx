"use client";

import { useEffect, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { Button, Empty, Field, Input, Notice, Select, Textarea } from "@/components/ui";

export default function SettingsPage() {
  const { business, refresh } = useAuth();
  const [form, setForm] = useState({
    name: "",
    about: "",
    phone: "",
    address: "",
    slotInterval: 15,
    leadTimeMin: 60,
    horizonDays: 21,
    published: true,
  });
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!business) return;
    setForm({
      name: business.name,
      about: business.about ?? "",
      phone: business.phone ?? "",
      address: business.address ?? "",
      slotInterval: business.slotInterval ?? 15,
      leadTimeMin: business.leadTimeMin ?? 60,
      horizonDays: business.horizonDays ?? 21,
      published: business.published,
    });
  }, [business]);

  if (!business) return <Empty title="No shop linked to this account." />;

  async function save() {
    if (!business) return;
    setBusy(true);
    await updateDoc(doc(db, "businesses", business.id), {
      name: form.name.trim(),
      about: form.about.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      slotInterval: Number(form.slotInterval),
      leadTimeMin: Number(form.leadTimeMin),
      horizonDays: Number(form.horizonDays),
      published: form.published,
    });
    await refresh();
    setBusy(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/${business.slug}`
      : `/${business.slug}`;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <p className="eyebrow">Shop</p>
      <h1 className="mt-2 font-display text-title">Settings</h1>

      <div className="mt-8 rounded border border-line bg-surface p-5">
        <p className="eyebrow">Your booking link</p>
        <p className="mt-2 break-all font-mono text-sm">{link}</p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => navigator.clipboard?.writeText(link)}
        >
          Copy link
        </Button>
      </div>

      <div className="mt-8 grid gap-6">
        {saved ? <Notice>Saved.</Notice> : null}

        <Field label="Shop name" htmlFor="name">
          <Input
            id="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>

        <Field label="About" htmlFor="about" hint="One or two lines on your booking page.">
          <Textarea
            id="about"
            value={form.about}
            onChange={(e) => setForm({ ...form, about: e.target.value })}
          />
        </Field>

        <Field label="Mobile number" htmlFor="phone">
          <Input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>

        <Field label="Address" htmlFor="address">
          <Input
            id="address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </Field>

        <div className="grid gap-6 sm:grid-cols-3">
          <Field label="Slot spacing" htmlFor="interval" hint="Minutes between starts.">
            <Select
              id="interval"
              value={form.slotInterval}
              onChange={(e) => setForm({ ...form, slotInterval: Number(e.target.value) })}
            >
              {[10, 15, 20, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Notice needed" htmlFor="lead" hint="Soonest anyone can book.">
            <Select
              id="lead"
              value={form.leadTimeMin}
              onChange={(e) => setForm({ ...form, leadTimeMin: Number(e.target.value) })}
            >
              {[0, 30, 60, 120, 240, 1440].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "None" : n >= 1440 ? "1 day" : `${n} min`}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Book ahead" htmlFor="horizon" hint="How far out.">
            <Select
              id="horizon"
              value={form.horizonDays}
              onChange={(e) => setForm({ ...form, horizonDays: Number(e.target.value) })}
            >
              {[7, 14, 21, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <label className="flex items-start gap-3 rounded border border-line p-4">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => setForm({ ...form, published: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[color:var(--moss)]"
          />
          <span>
            <span className="font-medium">Taking bookings</span>
            <span className="mt-1 block text-sm text-muted">
              Turn this off to close the booking page without deleting anything.
            </span>
          </span>
        </label>

        <div>
          <Button size="lg" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
