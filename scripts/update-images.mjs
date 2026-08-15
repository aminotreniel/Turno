/**
 * Attaches a category-relevant image URL to each seeded shop.
 * Images are keyword placeholders (loremflickr) — no Firebase Storage needed,
 * just a string field on the business doc. Locks keep each image stable.
 *
 *   node update-images.mjs demo-shops@turno.ph somepassword
 */
import { readFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, getDoc, updateDoc } from "firebase/firestore";

const env = Object.fromEntries(
  readFileSync(new URL("./.env.local", import.meta.url), "utf8")
    .split("\n").filter((l) => l.includes("=")).map((l) => {
      const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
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
if (!email || !password) { console.error("Usage: node update-images.mjs <email> <password>"); process.exit(1); }

const img = (tags, lock) => `https://loremflickr.com/800/640/${tags}?lock=${lock}`;

const IMAGES = {
  "fadehouse-cebu": img("barbershop", 21),
  "gentlemens-cut": img("barber,shave", 42),
  "sharp-and-co": img("haircut,barber", 63),
  "bloom-salon": img("hair,salon", 11),
  "glow-beauty-lounge": img("beauty,spa", 24),
  "serene-nail-studio": img("manicure,nails", 37),
  "brightsmile-dental": img("dentist,dental", 5),
  "pearl-dental-care": img("dental,clinic", 9),
  "zen-wellness": img("massage,spa", 14),
  "inkedup-tattoo": img("tattoo,studio", 28),
};

await signInWithEmailAndPassword(auth, email, password);

let updated = 0, missing = 0;
for (const [slug, imageUrl] of Object.entries(IMAGES)) {
  const ptr = await getDoc(doc(db, "slugs", slug));
  if (!ptr.exists()) { console.log("• /" + slug + " not found — skipped"); missing++; continue; }
  await updateDoc(doc(db, "businesses", ptr.data().businessId), { imageUrl });
  console.log("✓ /" + slug + "  ← " + imageUrl);
  updated++;
}
console.log(`\nDone. ${updated} updated, ${missing} missing.`);
process.exit(0);
