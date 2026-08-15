import type { Timestamp } from "firebase/firestore";

export type Vertical = "barbershop" | "salon" | "dental" | "other";

export const VERTICALS: { id: Vertical; label: string }[] = [
  { id: "barbershop", label: "Barbershop" },
  { id: "salon", label: "Salon / spa" },
  { id: "dental", label: "Dental clinic" },
  { id: "other", label: "Something else" },
];

/** Weekly opening hours. Key is day of week, 0 = Sunday. */
export type Interval = { start: string; end: string }; // "09:00"
export type WeekHours = Record<number, Interval[]>;

export type Business = {
  id: string;
  ownerUid: string;
  name: string;
  slug: string;
  vertical: Vertical;
  about: string;
  phone: string;
  address: string;
  timezone: string; // e.g. "Asia/Manila"
  slotInterval: number; // minutes between bookable starts
  leadTimeMin: number; // can't book sooner than this
  horizonDays: number; // how far ahead bookings open
  published: boolean;
  createdAt?: Timestamp;
};

export type Service = {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  bufferMin: number; // cleanup / turnaround after the service
  price: number; // whole pesos
  staffIds: string[]; // empty = anyone
  active: boolean;
  order: number;
};

export type Staff = {
  id: string;
  name: string;
  role: string;
  hours: WeekHours;
  active: boolean;
  order: number;
};

/** Owner-scheduled time off. */
export type Block = {
  id: string;
  staffId: string;
  reason: string;
  startAt: Timestamp;
  endAt: Timestamp;
};

export type AppointmentStatus = "confirmed" | "cancelled" | "completed" | "no_show";

export type Appointment = {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  note: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  staffName: string;
  startAt: Timestamp;
  endAt: Timestamp;
  durationMin: number;
  price: number;
  status: AppointmentStatus;
  source: "web" | "messenger" | "walkin" | "manual";
  createdAt: Timestamp;
};

/**
 * Public record that a slot is spoken for. Deliberately contains no customer
 * data — this is the only booking collection the public can read, so the
 * availability grid never leaks who booked what.
 */
export type SlotLock = {
  staffId: string;
  slotKey: string;
  appointmentId: string;
  expiresAt: Timestamp | null; // set while held, cleared on confirm
};
