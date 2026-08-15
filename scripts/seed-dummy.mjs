/**
 * Seeds a spread of published demo shops so the directory has something to show.
 *
 *   node scripts/seed-dummy.mjs demo-shops@turno.ph somepassword
 *
 * All shops are attached to one demo owner account (the rules only require that
 * each business's ownerUid matches the signed-in user). Idempotent per slug —
 * re-running skips shops that already exist.
 */
import { readFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

const env = Object.fromEntries(
  readFileSync(new URL("./.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const app = initializeApp({
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = getFirestore(app);

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error("Usage: node scripts/seed-dummy.mjs <email> <password>");
  process.exit(1);
}

/* ------------------------------------------------------- helpers */

const WEEKDAY = [{ start: "09:00", end: "19:00" }];
const DENTAL = [{ start: "08:00", end: "12:00" }, { start: "13:00", end: "17:00" }];

function hoursFor(vertical) {
  const set = vertical === "dental" ? DENTAL : WEEKDAY;
  return {
    0: vertical === "barbershop" ? [{ start: "10:00", end: "17:00" }] : [],
    1: set, 2: set, 3: set, 4: set, 5: set, 6: set,
  };
}

/* ------------------------------------------------------- dummy data */

const SHOPS = [
  {
    slug: "fadehouse-cebu", name: "Fadehouse Cebu", vertical: "barbershop",
    about: "Skin fades, tapers and classic cuts. Walk-ins welcome, bookings skip the line.",
    phone: "0917 555 0110", address: "Osmeña Blvd, Cebu City",
    staff: [["Marco", "Owner, senior barber"], ["JR", "Barber"], ["Dennis", "Barber"]],
    services: [
      ["Haircut", 30, 220, "Wash and style included."],
      ["Skin fade", 45, 300, ""],
      ["Haircut + shave", 45, 350, ""],
      ["Kids cut", 20, 160, "12 and under."],
      ["Beard trim", 20, 130, ""],
    ],
  },
  {
    slug: "gentlemens-cut", name: "The Gentlemen's Cut", vertical: "barbershop",
    about: "An old-school chair shave and a proper hot towel.",
    phone: "0917 555 0134", address: "AS Fortuna St, Mandaue City",
    staff: [["Ramon", "Master barber"], ["Kevin", "Barber"]],
    services: [
      ["Signature haircut", 40, 280, ""],
      ["Hot towel shave", 30, 250, ""],
      ["Beard sculpt", 25, 180, ""],
      ["Father & son", 50, 380, "One adult, one kid."],
    ],
  },
  {
    slug: "sharp-and-co", name: "Sharp & Co Barbers", vertical: "barbershop",
    about: "Modern cuts near the airport. Fast, clean, on time.",
    phone: "0917 555 0148", address: "ML Quezon Ave, Lapu-Lapu City",
    staff: [["Paolo", "Owner"], ["Nico", "Barber"]],
    services: [
      ["Haircut", 30, 200, ""],
      ["Fade + design", 50, 340, "Line work extra."],
      ["Buzz cut", 15, 120, ""],
    ],
  },
  {
    slug: "bloom-salon", name: "Bloom Salon & Spa", vertical: "salon",
    about: "Colour, treatments and a quiet afternoon for yourself.",
    phone: "0917 555 0202", address: "Banilad Town Centre, Cebu City",
    staff: [["Grace", "Senior stylist"], ["Mimi", "Colourist"], ["Joy", "Nail tech"]],
    services: [
      ["Wash & blow-dry", 45, 450, ""],
      ["Hair colour", 120, 1900, "Roots and full length."],
      ["Keratin treatment", 150, 2800, ""],
      ["Manicure", 40, 280, ""],
      ["Pedicure", 50, 350, ""],
    ],
  },
  {
    slug: "glow-beauty-lounge", name: "Glow Beauty Lounge", vertical: "salon",
    about: "Brows, lashes and skin. Book a slot, not a wait.",
    phone: "0917 555 0219", address: "Jupiter St, Makati City",
    staff: [["Bea", "Lash artist"], ["Trish", "Aesthetician"]],
    services: [
      ["Classic lash set", 90, 1200, ""],
      ["Brow shape & tint", 45, 600, ""],
      ["Facial", 60, 900, "Deep-clean and hydrate."],
      ["Waxing (underarm)", 20, 250, ""],
    ],
  },
  {
    slug: "serene-nail-studio", name: "Serene Nail Studio", vertical: "salon",
    about: "Gel, soft-gel and nail art in a calm little studio.",
    phone: "0917 555 0233", address: "Maginhawa St, Quezon City",
    staff: [["Kaye", "Nail artist"], ["Lou", "Nail tech"]],
    services: [
      ["Gel manicure", 60, 550, ""],
      ["Soft-gel extensions", 120, 1200, ""],
      ["Nail art (per nail)", 15, 80, ""],
      ["Foot spa + pedicure", 70, 650, ""],
    ],
  },
  {
    slug: "brightsmile-dental", name: "BrightSmile Dental Clinic", vertical: "dental",
    about: "Family dentistry with same-week appointments.",
    phone: "0917 555 0301", address: "Gorordo Ave, Cebu City",
    staff: [["Dr. Reyes", "Dentist"], ["Dr. Lim", "Orthodontist"]],
    services: [
      ["Consultation", 30, 500, ""],
      ["Oral prophylaxis", 45, 1200, "Cleaning and polish."],
      ["Tooth extraction", 60, 2000, ""],
      ["Light-cure filling", 45, 1500, ""],
    ],
  },
  {
    slug: "pearl-dental-care", name: "Pearl Dental Care", vertical: "dental",
    about: "Gentle dentistry, honest quotes, no upsell.",
    phone: "0917 555 0318", address: "Roxas Ave, Davao City",
    staff: [["Dr. Santos", "Dentist"]],
    services: [
      ["Check-up & clean", 45, 1000, ""],
      ["Braces adjustment", 30, 800, ""],
      ["Whitening", 90, 6500, "In-clinic, one session."],
    ],
  },
  {
    slug: "zen-wellness", name: "Zen Wellness Massage", vertical: "other",
    about: "Therapeutic and Swedish massage. Unknot after work.",
    phone: "0917 555 0405", address: "Salinas Dr, Cebu City",
    staff: [["Aida", "Therapist"], ["Ben", "Therapist"]],
    services: [
      ["Swedish massage (60m)", 60, 700, ""],
      ["Deep tissue (90m)", 90, 1000, ""],
      ["Foot reflexology", 45, 450, ""],
    ],
  },
  {
    slug: "inkedup-tattoo", name: "InkedUp Tattoo Studio", vertical: "other",
    about: "Custom work and walk-in flash. Consult before we ink.",
    phone: "0917 555 0421", address: "Mango Ave, Cebu City",
    staff: [["Rex", "Artist"], ["Mia", "Artist"]],
    services: [
      ["Consultation", 30, 0, "Free — talk through your design."],
      ["Small tattoo", 60, 1500, "Palm-sized, single session."],
      ["Half-sleeve session", 180, 6000, "Per session."],
    ],
  },
];

/* ------------------------------------------------------- run */

const cred = await createUserWithEmailAndPassword(auth, email, password).catch(
  (e) =>
    e.code === "auth/email-already-in-use"
      ? signInWithEmailAndPassword(auth, email, password)
      : Promise.reject(e)
);
const uid = cred.user.uid;
console.log("Signed in as", email, "(uid " + uid + ")");

let created = 0, skipped = 0;

for (const shop of SHOPS) {
  if ((await getDoc(doc(db, "slugs", shop.slug))).exists()) {
    console.log("• /" + shop.slug + " already exists — skipped");
    skipped++;
    continue;
  }

  const businessRef = doc(collection(db, "businesses"));

  const root = writeBatch(db);
  root.set(businessRef, {
    ownerUid: uid,
    name: shop.name,
    slug: shop.slug,
    vertical: shop.vertical,
    about: shop.about,
    phone: shop.phone,
    address: shop.address,
    timezone: "Asia/Manila",
    slotInterval: shop.vertical === "barbershop" ? 15 : 30,
    leadTimeMin: 60,
    horizonDays: 21,
    published: true,
    createdAt: serverTimestamp(),
  });
  root.set(doc(db, "slugs", shop.slug), { businessId: businessRef.id, ownerUid: uid });
  await root.commit();

  const contents = writeBatch(db);
  shop.staff.forEach(([name, role], order) => {
    contents.set(doc(collection(db, "businesses", businessRef.id, "staff")), {
      name, role, hours: hoursFor(shop.vertical), active: true, order,
    });
  });
  shop.services.forEach(([name, durationMin, price, description], order) => {
    contents.set(doc(collection(db, "businesses", businessRef.id, "services")), {
      name, description, durationMin, bufferMin: 5, price, staffIds: [], active: true, order,
    });
  });
  await contents.commit();

  console.log("✓ /" + shop.slug + " (" + shop.vertical + ")");
  created++;
}

console.log(`\nDone. ${created} created, ${skipped} skipped, ${SHOPS.length} total.`);
process.exit(0);
