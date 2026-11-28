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

## 3. Camera instead of the sensors

No ESP32 needed. Do not run the USB bridge on the same point at the same time.

You need: a clear channel or tank, strongly dyed water (for example blue), white paper behind it,
a camera that does not move, and even light without glare.

1. Run the web app and open `http://localhost:3000/kamera` (browser cameras need localhost or https).
2. Start the camera. Drag the **Hulu** (upstream) and **Hilir** (downstream) boxes: bottom edge on the channel floor,
   top edge at the full level. Enter the real height of the box in cm.
3. Pour a little water, choose **Warna air**, then click on the water.
4. For debris detection: drag the **Sampah** box, empty the channel, click **Rekam saluran kosong**.
5. Compare the numbers with a ruler. Adjust the colour tolerance if they are off.
6. To send to the web and app: log in as admin, pick the point, tick **Kirim status sekarang**.

Repeat steps 2 to 4 if the camera moves. Keep the tab visible; browsers slow down hidden tabs.
