# FloodPrint: web and USB bridge

Early warning for blocked drains. Two ultrasonic sensors sit upstream and downstream of a spot in a drain.
If water rises only upstream, something is blocking it. If both rise, it is high flow, most likely rain.
The web app shows where, why, and an estimate of the time left before the water reaches the limit.

Built by **Team Bulu Rebus** (SMK Strada Jakarta and SMA Tarsisius 1) for the IIT Challenge 2026.
The first version started in [orvin-prog/claude-floodprint-web](https://github.com/orvin-prog/claude-floodprint-web).

Companion repositories: Android app in `floodprint-android`.

## What is here

| Folder | What |
|---|---|
| `src/` | Next.js 16 app: live map, drain view, alerts, news, education, admin (full CRUD) |
| `src/app/kamera` | Camera mode: reads water height and debris from a webcam instead of the sensors |
| `bridge/` | Node.js bridge: reads the ESP32-C3 over USB serial, estimates time-to-full, writes to Firestore |
| `content/` | Built-in flood education articles (Indonesian) |
| `firestore.rules` | Everyone reads, only admin accounts write |
| `CONTRACT.md` | Data shared with the Android app |

Firmware for the ESP32-C3 SuperMini lives in [orvin-prog/floodprint](https://github.com/orvin-prog/floodprint).

## Run it

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web app config
npm run dev
```

Without Firebase config the app keeps its data in the browser only and accepts any admin login.
Do not publish it in that mode.

Setup of Firebase and the device: see [SETUP.md](SETUP.md).

## Camera mode (no hardware)

Open `/kamera` on localhost, point the webcam at the side of a clear channel with dyed water, and calibrate.
It writes the same data as the USB bridge, so the web and the Android app work unchanged.
Steps are in [SETUP.md](SETUP.md). Unit tests: `node --test src/lib/vision.test.mjs`.

## Bridge

```bash
cd bridge
npm install
npm run cek      # checks the Firebase connection
npm start        # reads the ESP32 over USB
npm test         # unit tests for the time-to-full estimate
```

## Notes

- Camera mode is tested with a synthetic image only, not yet with a real camera and water.
- Thresholds in the firmware are first estimates for a model tank and need calibration.
- The estimate of time-to-full is unit tested, but has not yet been checked against a real tank.
