/**
 * The booking API.
 *
 * Every scheduling operation lives here, not in a page component — so the
 * Messenger bot, a walk-in tablet, or an admin script can reuse it verbatim.
 * The web UI is just the first client.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Appointment, Block, Business, Service, Staff } from "./types";
import { computeSlots, occupiedSlotKeys, type BusyInterval, type Slot } from "./availability";
import {
  type DayKey,
  dayId,
  instantToZoned,
  slotKey,
  zonedToInstant,
} from "./time";

export class SlotTakenError extends Error {
  constructor() {
    super("That time was just booked by someone else. Pick another slot.");
    this.name = "SlotTakenError";
  }
}

/* ------------------------------------------------------------------ reads */

export async function getBusinessBySlug(slug: string): Promise<Business | null> {
  const pointer = await getDoc(doc(db, "slugs", slug.toLowerCase()));
  if (!pointer.exists()) return null;
  const snap = await getDoc(doc(db, "businesses", pointer.data().businessId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Business, "id">) };
}

export async function getBusinessById(id: string): Promise<Business | null> {
  const snap = await getDoc(doc(db, "businesses", id));
  return snap.exists() ? { id: snap.id, ...(snap.data() as Omit<Business, "id">) } : null;
}

export async function getBusinessByOwner(uid: string): Promise<Business | null> {
  const snap = await getDocs(
    query(collection(db, "businesses"), where("ownerUid", "==", uid), limit(1))
  );
  const first = snap.docs[0];
  return first ? { id: first.id, ...(first.data() as Omit<Business, "id">) } : null;
}

export async function listServices(businessId: string, activeOnly = true): Promise<Service[]> {
  const snap = await getDocs(collection(db, "businesses", businessId, "services"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Service, "id">) }))
    .filter((s) => (activeOnly ? s.active : true))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function listStaff(businessId: string, activeOnly = true): Promise<Staff[]> {
  const snap = await getDocs(collection(db, "businesses", businessId, "staff"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Staff, "id">) }))
    .filter((s) => (activeOnly ? s.active : true))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function listPublishedBusinesses(max = 30): Promise<Business[]> {
  const snap = await getDocs(
    query(collection(db, "businesses"), where("published", "==", true), limit(max))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Business, "id">) }));
}

/* ---------------------------------------------------------- availability */

async function loadDayBusy(business: Business, day: DayKey) {
  const prefix = dayId(day);

  // Locks are keyed `${staffId}__${yyyymmdd}-${hhmm}` so one range query per day.
  const locksSnap = await getDocs(
    collection(db, "businesses", business.id, "slotLocks")
  );
  const now = Date.now();
  const lockedSlotKeys = new Set<string>();
  for (const d of locksSnap.docs) {
    const data = d.data() as { slotKey?: string; expiresAt?: Timestamp | null };
    if (!data.slotKey?.startsWith(prefix)) continue;
    // An expired hold no longer reserves anything.
    if (data.expiresAt && data.expiresAt.toMillis() < now) continue;
    lockedSlotKeys.add(d.id);
  }

  const dayStart = zonedToInstant(business.timezone, day.year, day.month, day.day, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);
  const blocksSnap = await getDocs(
    query(
      collection(db, "businesses", business.id, "blocks"),
      where("startAt", "<", Timestamp.fromDate(dayEnd)),
      orderBy("startAt")
    )
  );

  const blocks: BusyInterval[] = [];
  for (const d of blocksSnap.docs) {
    const b = d.data() as Omit<Block, "id">;
    if (b.endAt.toDate() <= dayStart) continue;
    const s = instantToZoned(business.timezone, b.startAt.toDate());
    const e = instantToZoned(business.timezone, b.endAt.toDate());
    blocks.push({
      staffId: b.staffId,
      startMin: b.startAt.toDate() < dayStart ? 0 : s.hour * 60 + s.minute,
      endMin: b.endAt.toDate() > dayEnd ? 24 * 60 : e.hour * 60 + e.minute,
    });
  }

  return { lockedSlotKeys, blocks };
}

export async function getAvailability(args: {
  business: Business;
  service: Service;
  staff: Staff[];
  day: DayKey;
  staffId?: string; // narrow to one person
}): Promise<Slot[]> {
  const { business, service, staff, day, staffId } = args;
  const { lockedSlotKeys, blocks } = await loadDayBusy(business, day);
  const slots = computeSlots({ business, service, staff, day, lockedSlotKeys, blocks });
  if (!staffId) return slots;
  return slots
    .filter((s) => s.staffIds.includes(staffId))
    .map((s) => ({ ...s, staffIds: [staffId] }));
}

/* --------------------------------------------------------------- writing */

function bookingCode() {
  const alphabet = "ACDEFGHJKLMNPQRTUVWXY3479";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export type BookingRequest = {
  business: Business;
  service: Service;
  staff: Staff;
  day: DayKey;
  startMin: number;
  customerName: string;
  customerPhone: string;
  note?: string;
  source?: Appointment["source"];
};

/**
 * Books a slot atomically.
 *
 * Two people tapping 10:00 AM at the same moment is the failure that
 * embarrasses you in a live demo, so the write is a transaction over one lock
 * document per occupied slot. If any lock already exists, nobody's data is
 * written and the second customer gets told to pick again.
 */
export async function createBooking(req: BookingRequest): Promise<{ id: string; code: string }> {
  const { business, service, staff, day, startMin } = req;
  const step = business.slotInterval || 15;
  const total = service.durationMin + (service.bufferMin || 0);

  const startAt = zonedToInstant(
    business.timezone,
    day.year,
    day.month,
    day.day,
    Math.floor(startMin / 60),
    startMin % 60
  );
  const endAt = new Date(startAt.getTime() + service.durationMin * 60_000);

  const keys = occupiedSlotKeys(day, startMin, total, step);
  const apptRef = doc(collection(db, "businesses", business.id, "appointments"));
  const lockRefs = keys.map((k) =>
    doc(db, "businesses", business.id, "slotLocks", `${staff.id}__${k}`)
  );
  const code = bookingCode();

  await runTransaction(db, async (tx) => {
    const existing = await Promise.all(lockRefs.map((ref) => tx.get(ref)));
    const now = Date.now();

    for (const snap of existing) {
      if (!snap.exists()) continue;
      const held = snap.data() as { expiresAt?: Timestamp | null };
      if (held.expiresAt && held.expiresAt.toMillis() < now) continue; // stale hold
      throw new SlotTakenError();
    }

    tx.set(apptRef, {
      code,
      customerName: req.customerName.trim(),
      customerPhone: req.customerPhone.trim(),
      note: (req.note ?? "").trim(),
      serviceId: service.id,
      serviceName: service.name,
      staffId: staff.id,
      staffName: staff.name,
      startAt: Timestamp.fromDate(startAt),
      endAt: Timestamp.fromDate(endAt),
      durationMin: service.durationMin,
      price: service.price,
      status: "confirmed",
      source: req.source ?? "web",
      createdAt: serverTimestamp(),
    });

    lockRefs.forEach((ref, i) => {
      tx.set(ref, {
        staffId: staff.id,
        slotKey: keys[i],
        appointmentId: apptRef.id,
        expiresAt: null,
      });
    });
  });

  return { id: apptRef.id, code };
}

/** Cancelling frees the locks so the slot returns to the grid immediately. */
export async function cancelAppointment(business: Business, appointment: Appointment) {
  const step = business.slotInterval || 15;
  const z = instantToZoned(business.timezone, appointment.startAt.toDate());
  const day: DayKey = { year: z.year, month: z.month, day: z.day };
  const startMin = z.hour * 60 + z.minute;
  const total =
    (appointment.endAt.toMillis() - appointment.startAt.toMillis()) / 60_000;

  const batch = writeBatch(db);
  batch.update(doc(db, "businesses", business.id, "appointments", appointment.id), {
    status: "cancelled",
  });
  for (const k of occupiedSlotKeys(day, startMin, Math.max(total, step), step)) {
    batch.delete(doc(db, "businesses", business.id, "slotLocks", `${appointment.staffId}__${k}`));
  }
  await batch.commit();
}

export async function setAppointmentStatus(
  businessId: string,
  appointmentId: string,
  status: Appointment["status"]
) {
  const batch = writeBatch(db);
  batch.update(doc(db, "businesses", businessId, "appointments", appointmentId), { status });
  await batch.commit();
}

export async function listAppointments(
  businessId: string,
  fromInstant: Date,
  toInstant: Date
): Promise<Appointment[]> {
  const snap = await getDocs(
    query(
      collection(db, "businesses", businessId, "appointments"),
      where("startAt", ">=", Timestamp.fromDate(fromInstant)),
      where("startAt", "<", Timestamp.fromDate(toInstant)),
      orderBy("startAt")
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, "id">) }));
}

export { slotKey };
