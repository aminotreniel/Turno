import type { Business, Service, Staff } from "./types";
import {
  type DayKey,
  dayOfWeek,
  hhmmToMinutes,
  slotKey,
  zonedToInstant,
} from "./time";

export type Slot = {
  minutes: number; // from midnight, business-local
  staffIds: string[]; // who can actually take it
};

export type BusyInterval = { staffId: string; startMin: number; endMin: number };

/**
 * Pure function on purpose: no Firestore, no React. The Messenger bot, an
 * admin tool, or a test can all call this with the same inputs.
 */
export function computeSlots(args: {
  business: Business;
  service: Service;
  staff: Staff[];
  day: DayKey;
  lockedSlotKeys: Set<string>; // `${staffId}__${slotKey}`
  blocks: BusyInterval[];
  now?: Date;
}): Slot[] {
  const { business, service, staff, day, lockedSlotKeys, blocks } = args;
  const now = args.now ?? new Date();
  const step = business.slotInterval || 15;
  const total = service.durationMin + (service.bufferMin || 0);
  const earliest = new Date(now.getTime() + (business.leadTimeMin || 0) * 60_000);

  const eligible = staff.filter(
    (s) => s.active && (service.staffIds.length === 0 || service.staffIds.includes(s.id))
  );

  const dow = dayOfWeek(day);
  const byMinute = new Map<number, string[]>();

  for (const member of eligible) {
    const windows = member.hours?.[dow] ?? [];

    for (const window of windows) {
      const open = hhmmToMinutes(window.start);
      const close = hhmmToMinutes(window.end);

      for (let start = open; start + total <= close; start += step) {
        const end = start + total;

        // Already booked? Every slot the appointment would occupy must be free.
        let collides = false;
        for (let m = start; m < end; m += step) {
          if (lockedSlotKeys.has(`${member.id}__${slotKey(day, m)}`)) {
            collides = true;
            break;
          }
        }
        if (collides) continue;

        // Owner-scheduled time off.
        const blocked = blocks.some(
          (b) => b.staffId === member.id && start < b.endMin && end > b.startMin
        );
        if (blocked) continue;

        // Too soon to be useful.
        const instant = zonedToInstant(
          business.timezone,
          day.year,
          day.month,
          day.day,
          Math.floor(start / 60),
          start % 60
        );
        if (instant < earliest) continue;

        const list = byMinute.get(start) ?? [];
        list.push(member.id);
        byMinute.set(start, list);
      }
    }
  }

  return [...byMinute.entries()]
    .map(([minutes, staffIds]) => ({ minutes, staffIds }))
    .sort((a, b) => a.minutes - b.minutes);
}

/** Slot keys one appointment will occupy — used for both checking and locking. */
export function occupiedSlotKeys(
  day: DayKey,
  startMin: number,
  totalMin: number,
  step: number
): string[] {
  const keys: string[] = [];
  for (let m = startMin; m < startMin + totalMin; m += step) keys.push(slotKey(day, m));
  return keys;
}

/** Group slots into the parts of the day people actually think in. */
export function groupByPeriod(slots: Slot[]) {
  const groups: { label: string; slots: Slot[] }[] = [
    { label: "Morning", slots: [] },
    { label: "Afternoon", slots: [] },
    { label: "Evening", slots: [] },
  ];
  for (const s of slots) {
    if (s.minutes < 12 * 60) groups[0].slots.push(s);
    else if (s.minutes < 17 * 60) groups[1].slots.push(s);
    else groups[2].slots.push(s);
  }
  return groups.filter((g) => g.slots.length > 0);
}
