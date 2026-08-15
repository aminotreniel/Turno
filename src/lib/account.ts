import { doc, getDoc, serverTimestamp, writeBatch, collection } from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "./firebase";
import type { Vertical, WeekHours } from "./types";

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function isSlugFree(slug: string) {
  if (!slug || slug.length < 3) return false;
  const snap = await getDoc(doc(db, "slugs", slug));
  return !snap.exists();
}

/** Sensible opening hours per vertical, so a new shop is bookable in one step. */
export function defaultHours(vertical: Vertical): WeekHours {
  const weekday = [{ start: "09:00", end: "19:00" }];
  const dental = [{ start: "08:00", end: "12:00" }, { start: "13:00", end: "17:00" }];
  const set = vertical === "dental" ? dental : weekday;
  return {
    0: vertical === "barbershop" ? [{ start: "10:00", end: "17:00" }] : [],
    1: set,
    2: set,
    3: set,
    4: set,
    5: set,
    6: set,
  };
}

const STARTER_SERVICES: Record<Vertical, { name: string; durationMin: number; price: number }[]> = {
  barbershop: [
    { name: "Haircut", durationMin: 30, price: 200 },
    { name: "Haircut + shave", durationMin: 45, price: 320 },
    { name: "Kids cut", durationMin: 20, price: 150 },
  ],
  salon: [
    { name: "Wash & blow-dry", durationMin: 45, price: 400 },
    { name: "Hair colour", durationMin: 120, price: 1800 },
    { name: "Manicure", durationMin: 40, price: 250 },
  ],
  dental: [
    { name: "Consultation", durationMin: 30, price: 500 },
    { name: "Oral prophylaxis", durationMin: 45, price: 1200 },
    { name: "Tooth extraction", durationMin: 60, price: 2000 },
  ],
  other: [{ name: "Standard appointment", durationMin: 30, price: 500 }],
};

export type SignUpInput = {
  email: string;
  password: string;
  businessName: string;
  slug: string;
  vertical: Vertical;
  ownerName: string;
  phone: string;
  address: string;
};

/**
 * Creates the owner account and everything a shop needs to take its first
 * booking: the business, one staff member, and starter services they can edit.
 */
export async function signUpBusiness(input: SignUpInput) {
  const slug = slugify(input.slug);
  if (!(await isSlugFree(slug))) throw new Error("That link is taken. Try another.");

  const cred = await createUserWithEmailAndPassword(auth, input.email, input.password);
  const uid = cred.user.uid;

  const businessRef = doc(collection(db, "businesses"));
  const staffRef = doc(collection(db, "businesses", businessRef.id, "staff"));

  // Two commits, deliberately. Subcollection rules check ownership by reading
  // the parent business doc, so the business has to exist before its staff and
  // services can be written.
  const root = writeBatch(db);

  root.set(businessRef, {
    ownerUid: uid,
    name: input.businessName.trim(),
    slug,
    vertical: input.vertical,
    about: "",
    phone: input.phone.trim(),
    address: input.address.trim(),
    timezone: "Asia/Manila",
    slotInterval: input.vertical === "barbershop" ? 15 : 30,
    leadTimeMin: 60,
    horizonDays: 21,
    published: true,
    createdAt: serverTimestamp(),
  });

  root.set(doc(db, "slugs", slug), { businessId: businessRef.id, ownerUid: uid });
  await root.commit();

  const contents = writeBatch(db);

  contents.set(staffRef, {
    name: input.ownerName.trim(),
    role: "Owner",
    hours: defaultHours(input.vertical),
    active: true,
    order: 0,
  });

  STARTER_SERVICES[input.vertical].forEach((s, i) => {
    contents.set(doc(collection(db, "businesses", businessRef.id, "services")), {
      name: s.name,
      description: "",
      durationMin: s.durationMin,
      bufferMin: 5,
      price: s.price,
      staffIds: [],
      active: true,
      order: i,
    });
  });

  await contents.commit();
  return { businessId: businessRef.id, slug };
}
