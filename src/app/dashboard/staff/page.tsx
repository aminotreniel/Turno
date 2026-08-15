"use client";

import { useCallback, useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { listStaff } from "@/lib/booking";
import { defaultHours } from "@/lib/account";
import type { Staff, WeekHours } from "@/lib/types";
import { DAY_NAMES } from "@/lib/time";
import { Button, Empty, Field, Input, Spinner } from "@/components/ui";

export default function StaffPage() {
  const { business } = useAuth();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");

  const load = useCallback(async () => {
    if (!business) return;
    setStaff(await listStaff(business.id, false));
  }, [business]);

  useEffect(() => {
    load();
  }, [load]);

  if (!business) return <Empty title="No shop linked to this account." />;

  async function addStaff() {
    if (!business || newName.trim().length < 2) return;
    await addDoc(collection(db, "businesses", business.id, "staff"), {
      name: newName.trim(),
      role: newRole.trim(),
      hours: defaultHours(business.vertical),
      active: true,
      order: staff?.length ?? 0,
    });
    setNewName("");
    setNewRole("");
    load();
  }

  async function setHours(id: string, hours: WeekHours) {
    if (!business) return;
    await updateDoc(doc(db, "businesses", business.id, "staff", id), { hours });
    load();
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <p className="eyebrow">Who&rsquo;s on the floor</p>
      <h1 className="mt-2 font-display text-title">Staff</h1>

      <div className="mt-8 rounded border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Name" htmlFor="staff-name">
            <Input
              id="staff-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Jomar"
            />
          </Field>
          <Field label="Role" htmlFor="staff-role">
            <Input
              id="staff-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Barber"
            />
          </Field>
          <Button onClick={addStaff}>Add</Button>
        </div>
      </div>

      <div className="mt-8">
        {staff === null ? (
          <Spinner />
        ) : staff.length === 0 ? (
          <Empty title="Nobody added yet." />
        ) : (
          <ul className="grid gap-px overflow-hidden rounded border border-line bg-line">
            {staff.map((m) => (
              <li key={m.id} className={`bg-paper p-5 ${m.active ? "" : "opacity-50"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">{m.name}</p>
                    <p className="text-sm text-muted">{m.role || "Staff"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="ghost"
                      onClick={() => setOpenId(openId === m.id ? null : m.id)}
                      aria-expanded={openId === m.id}
                    >
                      {openId === m.id ? "Hide hours" : "Hours"}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        await updateDoc(doc(db, "businesses", business.id, "staff", m.id), {
                          active: !m.active,
                        });
                        load();
                      }}
                    >
                      {m.active ? "Set as away" : "Bring back"}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        if (!confirm(`Remove ${m.name}? Existing bookings stay.`)) return;
                        await deleteDoc(doc(db, "businesses", business.id, "staff", m.id));
                        load();
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </div>

                {openId === m.id ? (
                  <div className="mt-5 grid gap-2 border-t border-line pt-5">
                    {DAY_NAMES.map((label, dow) => {
                      const windows = m.hours?.[dow] ?? [];
                      const on = windows.length > 0;
                      const w = windows[0] ?? { start: "09:00", end: "18:00" };
                      return (
                        <div key={dow} className="flex flex-wrap items-center gap-3">
                          <label className="flex min-w-[92px] items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={on}
                              className="h-4 w-4 accent-[color:var(--moss)]"
                              onChange={(e) =>
                                setHours(m.id, {
                                  ...m.hours,
                                  [dow]: e.target.checked ? [w] : [],
                                })
                              }
                            />
                            <span className="font-mono">{label}</span>
                          </label>
                          {on ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={w.start}
                                onChange={(e) =>
                                  setHours(m.id, {
                                    ...m.hours,
                                    [dow]: [{ ...w, start: e.target.value }],
                                  })
                                }
                                className="min-h-[40px] rounded border border-line bg-paper px-2 font-mono text-sm"
                              />
                              <span className="text-muted">to</span>
                              <input
                                type="time"
                                value={w.end}
                                onChange={(e) =>
                                  setHours(m.id, {
                                    ...m.hours,
                                    [dow]: [{ ...w, end: e.target.value }],
                                  })
                                }
                                className="min-h-[40px] rounded border border-line bg-paper px-2 font-mono text-sm"
                              />
                            </div>
                          ) : (
                            <span className="text-sm text-muted">Day off</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
