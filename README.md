# Open World

**[Download Open World for Android (APK · v1.0.3)](https://github.com/nastylex/Open-World/raw/6b80acf64fd19d6efa91035937a8e4b8f8156022/downloads/OpenWorld.apk)** · **[Open the web app](https://open-world-mu.vercel.app/)**

Track your route, distance and pace with GPS. Run solo, join a team or compete in the daily 5 km race.

## Get started on Android

1. On a phone running Android 8 or later, download the APK above. Open `OpenWorld.apk` from **Downloads** and tap **Install** or **Update**.
2. Open **My Profile → Sign in or register** to create an account, or run offline as a guest. Guest runs stay on your device and separate from your account.
3. Tap **Start → Start now** and allow precise location. Keep the app open during your run, then tap **Finish → Save run**.

Signed-in runs are private by default. Publishing shares the full route, including both endpoints. Profiles show totals, pace and streaks, and signed-in users can see activity statistics and timestamps.

## Run locally

Use Node.js 24. Run `npm ci` then `npm start` and open http://127.0.0.1:3000. The server uses SQLite in world.sqlite. For local registration read the one-time code in the terminal. Configure SMTP_URL and MAIL_FROM to send codes by email. HOST, PORT and DB override the local bind address, port and database file. Use HTTPS for GPS outside localhost. Use one server process per database. Run `npm run build` to regenerate web/map.js after changing map.js.

## Build the Android app

For a local debug build set ANDROID_HOME to an SDK with platform 35 and build tools 35.0.0, install JDK 17 or newer and zip, then run `bash android/build.sh`. The APK is written to build/OpenWorld.apk.

## Running and events

Allow precise location and keep the app in the foreground. Finish and save before closing. Choose a safe route. Start and finish names use nearby loaded place labels when available. The app requests global map tiles from OpenFreeMap and ships a Kampala area overview for offline use.

The daily 5 km race starts at 06:00 UTC and lasts one hour. Custom races take 3–10 invitees. The first qualifying progress update received by the server wins. Reminders work while the app is open. Rankings use total distance. A check indicates an average of 6:30/km or faster. Team founders need a 7 km average and teams need three members to compete.

This is a development build. Distances are client-reported. Competitive fraud protection, background location services, push delivery and production-scale data storage are outside this build. The single-process database stores a JSON snapshot and polling refreshes active accounts every six seconds.

## Credits

Map data © OpenStreetMap contributors under ODbL (https://www.openstreetmap.org/copyright), via OpenFreeMap and OpenMapTiles. The local vector tiles in web/tiles are distributed under ODbL. Runner avatars illustrated with OpenAI ImageGen. Leaflet, Lucide and Manrope license texts are in licenses/.

## Vercel

The web build serves web/ and routes /api to api/index.js. Connect a dedicated private Vercel Blob store with BLOB_READ_WRITE_TOKEN. The function reads a single JSON snapshot from origin and uses conditional writes for concurrent changes. This design suits small test groups. Each poll reads the snapshot and each change rewrites it. Use separate storage for untrusted previews. Local development still uses SQLite.

Hosted registration uses a username and password (12–128 characters). Keep your password safe as password reset is unavailable. Set SMTP_URL and MAIL_FROM to enable the separate email-code flow. No development codes are printed on Vercel.
