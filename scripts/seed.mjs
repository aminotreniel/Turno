/**
 * Creates a demo barbershop so you have something to click through.
 *
 *   node scripts/seed.mjs demo@turno.ph yourpassword
 *
 * Uses the same client SDK and the same security rules as the app, so if this
 * runs clean your rules are deployed correctly.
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
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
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
  console.error("Usage: node scripts/seed.mjs <email> <password>");
  process.exit(1);
}

const SLUG = "kuyajomar";
const WEEK = { start: "09:00", end: "19:00" };
const hours = { 0: [{ start: "10:00", end: "17:00" }], 1: [WEEK], 2: [WEEK], 3: [WEEK], 4: [WEEK], 5: [WEEK], 6: [WEEK] };

const cred = await createUserWithEmailAndPassword(auth, email, password).catch(
  (e) =>
    e.code === "auth/email-already-in-use"
      ? signInWithEmailAndPassword(auth, email, password)
      : Promise.reject(e)
);
const uid = cred.user.uid;

if ((await getDoc(doc(db, "slugs", SLUG))).exists()) {
  console.log(`/${SLUG} already exists — nothing to do.`);
  process.exit(0);
}

const businessRef = doc(collection(db, "businesses"));

const root = writeBatch(db);
root.set(businessRef, {
  ownerUid: uid,
  name: "Kuya Jomar Barbers",
  slug: SLUG,
  vertical: "barbershop",
  about: "Walk-ins welcome, but bookings jump the queue.",
  phone: "0917 123 4567",
  address: "Mango Ave, Cebu City",
  timezone: "Asia/Manila",
  slotInterval: 15,
  leadTimeMin: 60,
  horizonDays: 21,
  published: true,
  createdAt: serverTimestamp(),
});
root.set(doc(db, "slugs", SLUG), { businessId: businessRef.id, ownerUid: uid });
await root.commit();

const contents = writeBatch(db);
[
  ["Jomar", "Owner, senior barber"],
  ["Rico", "Barber"],
  ["Ana", "Barber"],
].forEach(([name, role], order) => {
  contents.set(doc(collection(db, "businesses", businessRef.id, "staff")), {
    name,
    role,
    hours,
    active: true,
    order,
  });
});

[
  ["Haircut", 30, 200, "Wash and style included."],
  ["Fade cut", 45, 280, ""],
  ["Haircut + shave", 45, 320, ""],
  ["Kids cut", 20, 150, "12 and under."],
  ["Beard trim", 20, 120, ""],
].forEach(([name, durationMin, price, description], order) => {
  contents.set(doc(collection(db, "businesses", businessRef.id, "services")), {
    name,
    description,
    durationMin,
    bufferMin: 5,
    price,
    staffIds: [],
    active: true,
    order,
  });
});

await contents.commit();
console.log(`Seeded. Open /${SLUG} to book, or sign in as ${email}.`);
process.exit(0);
