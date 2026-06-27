# React Native Android APK Generator

Full-stack web application that builds a **debug Android APK** from an existing React Native project without modifying the original source.

## Project Structure

```text
Project/
├── myapp/          # Existing React Native project (myapp — never modified during builds)
├── server/         # Node.js + Express backend
├── client/         # React + Vite frontend
└── README.md
```

The RN folder on disk is `myapp`. Set `RN_PROJECT_PATH=../myapp` in `server/.env` (or rename the folder to `myapp` if you prefer).

## How It Works

1. User clicks **Generate Android APK**
2. Backend creates a unique build ID (e.g. `BUILD-8FHS2`)
3. The RN project is copied to `server/temp/BUILD-8FHS2/` (original untouched)
4. `node_modules` is copied from the source, or `npm install` runs if missing
5. Gradle runs `./gradlew assembleDebug`
6. APK is copied to `server/builds/BUILD-8FHS2.apk`
7. User downloads via `/download/BUILD-8FHS2.apk`

## Tech Stack

| Layer | Stack |
|-------|-------|
| Frontend | React, Vite, Axios |
| Backend | Node.js, Express, fs-extra, child_process, cors, dotenv, multer (reserved) |

## Prerequisites

- Node.js 20+
- Java JDK 17+
- Android SDK (`ANDROID_HOME` or `ANDROID_SDK_ROOT`)
- React Native dependencies installed in `myapp`

```bash
cd myapp
npm install
chmod +x android/gradlew   # Linux/macOS
```

## Setup

```bash
# From project root
npm run install:all

# Configure backend
cd server
cp .env.example .env
```

## Development

```bash
# From project root — starts API + UI together
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

> On macOS, port 5000 may conflict with AirPlay Receiver. Set `PORT=5001` in `server/.env` and update `client/vite.config.js` proxy if needed.

## Production

```bash
npm run build
npm start
```

Serves UI + API from the configured `PORT` (default 5000).

## API

### `POST /build`

Starts a new build.

```json
{
  "success": true,
  "buildId": "BUILD-8FHS2",
  "status": "Queued",
  "message": "Build started."
}
```

### `GET /status/:buildId`

```json
{ "status": "Building" }
```

On success:

```json
{
  "success": true,
  "status": "Success",
  "buildId": "BUILD-8FHS2",
  "downloadUrl": "/download/BUILD-8FHS2.apk"
}
```

On failure:

```json
{
  "success": false,
  "status": "Failed",
  "error": "Gradle build failed"
}
```

### `GET /download/:filename`

Returns the APK file.

## Server Architecture

```
server/
├── index.js
├── config.js
├── routes/
│   ├── build.js          # POST /build
│   └── download.js       # GET /download/:filename
├── controllers/
│   └── buildController.js
├── services/
│   ├── buildService.js   # Full pipeline orchestration
│   ├── gradleService.js  # npm + Gradle via spawn()
│   └── projectService.js # Copy/cleanup, build IDs
├── utils/
│   └── logger.js         # logs/build.log
├── temp/                 # Temporary project copies
├── builds/               # Generated APKs
├── uploads/              # Reserved for future assets
└── logs/
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `5000` | Server port |
| `RN_PROJECT_PATH` | `../myapp` | Path to React Native project |
| `TEMP_FOLDER` | `./temp` | Temporary project copies |
| `BUILD_FOLDER` | `./builds` | Generated APK storage |
| `BUILD_TIMEOUT_MS` | `1800000` | Build timeout (30 min) |

## Logging

Build events are written to `server/logs/build.log`:

- Start time, end time, duration
- Build ID
- Errors

## Error Handling

The API returns clear JSON errors for:

- Project not found
- Gradle missing / build failed
- Android SDK missing
- Java missing
- Build timeout
- APK not found
- Permission denied
- Disk full

## Future Extensibility

Prepared for (not implemented): release builds, AAB, app icon/splash, Firebase, Docker, auth, database.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `React Native project not found` | Check `RN_PROJECT_PATH` in `server/.env` |
| `Gradle build failed` | Run `cd myapp/android && ./gradlew assembleDebug` manually |
| `Android SDK not found` | Set `ANDROID_HOME` |
| `No space left on device` | Free 5–10 GB disk space |
| Port 5000 in use (macOS) | Set `PORT=5001` in `server/.env` |

## License

Private / internal use.
