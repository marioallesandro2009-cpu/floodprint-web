// Cek sambungan Firebase sebelum alat dipakai: npm run cek
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, setDoc, terminate } from "firebase/firestore";

const env = process.env;
const NEEDED = [
  ["NEXT_PUBLIC_FIREBASE_API_KEY", ".env.local"],
  ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", ".env.local"],
  ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", ".env.local"],
  ["NEXT_PUBLIC_FIREBASE_APP_ID", ".env.local"],
  ["ADMIN_EMAIL", "bridge/.env"],
  ["ADMIN_PASSWORD", "bridge/.env"],
];
const missing = NEEDED.filter(([name]) => !env[name]);
if (missing.length) {
  for (const [name, file] of missing) console.log(`BELUM  ${name} di ${file}`);
  process.exit(1);
}
console.log("OK     Berkas konfigurasi terisi");

let step = "masuk sebagai admin (cek email, sandi, dan Authentication > Email/Password)";
try {
  const app = initializeApp({
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
  const { user } = await signInWithEmailAndPassword(getAuth(app), env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  console.log(`OK     Login admin (UID ${user.uid})`);

  const db = getFirestore(app);
  step = "membaca Firestore (cek database sudah dibuat dan Rules sudah di-Publish)";
  const sites = await getDocs(collection(db, "sites"));
  console.log("OK     Firestore bisa dibaca");

  step = `menulis sebagai admin (buat dokumen admins/${user.uid} dan Publish firestore.rules)`;
  // Gabung dengan objek kosong: tidak mengubah isi, hanya menguji izin tulis.
  await setDoc(doc(db, "settings", "news"), {}, { merge: true });
  console.log("OK     Admin boleh menulis");

  if (sites.empty) console.log("NANTI  Belum ada titik. Buat di web: Admin > Titik.");
  for (const site of sites.docs) console.log(`Titik  ID ${site.id}  ${site.data().name}`);
  const siteId = env.SITE_ID || "titik-1";
  if (!sites.docs.some((d) => d.id === siteId)) console.log(`NANTI  SITE_ID di bridge/.env belum cocok (sekarang "${siteId}").`);
  await terminate(db);
  process.exit(0);
} catch (error) {
  console.log(`GAGAL  saat ${step}\n       ${error.code ?? error.message}`);
  process.exit(1);
}
