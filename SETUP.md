# Firebase and device setup

## 1. Firebase (once)

1. Create a project at https://console.firebase.google.com.
2. **Firestore Database**: create it (production mode).
3. **Rules**: paste `firestore.rules` and publish.
4. **Authentication**: enable Email/Password, then add one user (the admin). Copy its **User UID**.
5. In Firestore create collection `admins` with a document whose ID is that UID (any field, for example `role = admin`).
6. **Project settings**: add a Web app and copy its config into `.env.local` (see `.env.example`).
7. Run `npm run dev`, log in at `/admin`, and add a monitoring point under **Titik**. Note its ID.

## 2. Device over USB

1. Copy `bridge/.env.example` to `bridge/.env` and fill in the admin email, password and the site ID.
2. Upload the firmware (see the firmware repository).
3. Close any serial monitor, then:

```bash
cd bridge
npm install
npm run cek
npm start
```

`npm run uji` sends a safe, caution, danger, safe sequence without a device.
`npm run uji-kering` only prints it, without writing to Firebase.

The ESP32 calibrates for 5 seconds at start: keep the drain empty.
