"use client";

import { useCallback, useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { listServices } from "@/lib/booking";
import type { Service } from "@/lib/types";
import { peso } from "@/lib/time";
import { Button, Empty, Field, Input, Spinner, Textarea } from "@/components/ui";

const BLANK = {
  name: "",
  description: "",
  durationMin: 30,
  bufferMin: 5,
  price: 200,
};

export default function ServicesPage() {
  const { business } = useAuth();
  const [services, setServices] = useState<Service[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ ...BLANK });

  const load = useCallback(async () => {
    if (!business) return;
    setServices(await listServices(business.id, false));
  }, [business]);

  useEffect(() => {
    load();
  }, [load]);

  if (!business) return <Empty title="No shop linked to this account." />;

  async function save() {
    if (!business || draft.name.trim().length < 2) return;
    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      durationMin: Number(draft.durationMin) || 30,
      bufferMin: Number(draft.bufferMin) || 0,
      price: Number(draft.price) || 0,
    };
    if (editing === "new") {
      await addDoc(collection(db, "businesses", business.id, "services"), {
        ...payload,
        staffIds: [],
        active: true,
        order: services?.length ?? 0,
      });
    } else if (editing) {
      await updateDoc(doc(db, "businesses", business.id, "services", editing), payload);
    }
    setEditing(null);
    setDraft({ ...BLANK });
    load();
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">What you offer</p>
          <h1 className="mt-2 font-display text-title">Services</h1>
        </div>
        <Button
          onClick={() => {
            setDraft({ ...BLANK });
            setEditing("new");
          }}
        >
          Add service
        </Button>
      </div>

      {editing ? (
        <div className="mt-8 rounded border border-line bg-surface p-5">
          <div className="grid gap-5">
            <Field label="Name" htmlFor="svc-name">
              <Input
                id="svc-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Fade cut"
              />
            </Field>
            <Field label="Description" htmlFor="svc-desc">
              <Textarea
                id="svc-desc"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Optional — shown under the name on your booking page."
              />
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Minutes" htmlFor="svc-dur">
                <Input
                  id="svc-dur"
                  type="number"
                  min={5}
                  step={5}
                  value={draft.durationMin}
                  onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })}
                />
              </Field>
              <Field label="Turnaround" htmlFor="svc-buf" hint="Cleanup after.">
                <Input
                  id="svc-buf"
                  type="number"
                  min={0}
                  step={5}
                  value={draft.bufferMin}
                  onChange={(e) => setDraft({ ...draft, bufferMin: Number(e.target.value) })}
                />
              </Field>
              <Field label="Price (₱)" htmlFor="svc-price">
                <Input
                  id="svc-price"
                  type="number"
                  min={0}
                  step={10}
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                />
              </Field>
            </div>
            <div className="flex gap-3">
              <Button onClick={save}>Save service</Button>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-8">
        {services === null ? (
          <Spinner />
        ) : services.length === 0 ? (
          <Empty title="No services yet." />
        ) : (
          <ul className="grid gap-px overflow-hidden rounded border border-line bg-line">
            {services.map((s) => (
              <li key={s.id} className={`bg-paper p-5 ${s.active ? "" : "opacity-50"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">{s.name}</p>
                    <p className="font-mono text-xs text-muted">
                      {s.durationMin} min
                      {s.bufferMin ? ` + ${s.bufferMin} turnaround` : ""}
                    </p>
                    {s.description ? (
                      <p className="mt-1 text-sm text-muted">{s.description}</p>
                    ) : null}
                  </div>
                  <p className="font-mono">{peso(s.price)}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setDraft({
                        name: s.name,
                        description: s.description,
                        durationMin: s.durationMin,
                        bufferMin: s.bufferMin,
                        price: s.price,
                      });
                      setEditing(s.id);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      await updateDoc(
                        doc(db, "businesses", business.id, "services", s.id),
                        { active: !s.active }
                      );
                      load();
                    }}
                  >
                    {s.active ? "Hide from booking page" : "Show again"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      if (!confirm(`Delete "${s.name}"? Existing bookings stay.`)) return;
                      await deleteDoc(doc(db, "businesses", business.id, "services", s.id));
                      load();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
