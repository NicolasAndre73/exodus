<div align="center">

# 📱 Exodus

**Turn your phone into a remote control for your PC.**

Pause your anime, adjust the volume and shut down your computer without leaving bed.

![Laravel Go](https://img.shields.io/badge/Laravel_Go-beta-FF2D20?logo=laravel&logoColor=white)
![Go](https://img.shields.io/badge/Go-1.27+-00ADD8?logo=go&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-10%2F11-0078D4?logo=windows&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

</div>

---

## 💤 The problem

You lie down to watch Crunchyroll on your monitor, get sleepy, and have to get up just to turn off the PC.

## ✨ The solution

A lightweight **Laravel Go** server runs on your PC and serves a phone-friendly page. Just open it in your phone's browser on the same Wi-Fi network.

| Feature | What it does |
|---|---|
| ⏯ **Play / Pause** | Sends the Windows media key, works with any in-browser player |
| 🔊 **Volume** | Up, down and mute |
| ⏩ **Skip intro** | Jumps ~85s forward in the episode (configurable) |
| ⏲ **Sleep timer** | Pauses, then sleeps or shuts down after 15 to 90 min |
| 🌙 **Sleep** | Puts the PC to sleep right away |
| ⏻ **Shut down** | Shuts down with a 10s window to cancel |
| 🔒 **PIN** | Nobody on your network can control your PC without it |

## 🧱 Stack

- **[Laravel Go](https://laravel.com/go)**: backend, routing and single binary
- **Win32 API** (`user32.dll`): media key simulation
- **Vanilla HTML + JS**: mobile UI, no frontend build step

## 🚀 Getting started

### Requirements

- Windows 10 or 11
- Go 1.27+, Node.js 22+ and Git
- [Laravel CLI](https://laravel.com/go)

### Setup

**1. Clone and install**

```powershell
git clone https://github.com/NicolasAndre73/exodus.git
cd exodus
npm install
```

**2. Configure `.env`**

```env
SERVER_HOST=0.0.0.0
APP_URL=http://192.168.0.XX:8000
REMOTE_PIN=1234
SKIP_SECONDS=85
SEEK_STEP_SECONDS=10

# No database needed on Windows
DATABASE_URL=
SESSION_DRIVER=cookie
CACHE_STORE=memory
QUEUE_CONNECTION=sync
```

> Find your PC's IP with `ipconfig`.

> Developing in WSL or Linux? The tests need Postgres: run `docker compose up -d` and keep the `DATABASE_URL` from `.env.example`.

**3. Open the port in the firewall** (PowerShell as admin)

```powershell
New-NetFirewallRule -DisplayName "Exodus" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
```

**4. Run it**

```powershell
laravel dev
```

**5. Open it on your phone**

```
http://192.168.0.XX:8000/remote
```

Then use **"Add to Home Screen"** to make it feel like an app.

**Or install the Android app**

Open the latest run of the `mobile` workflow in the Actions tab, download the `exodus-android` artifact, unzip it and install `exodus.apk` on your phone (Android asks you to allow installs from that app once). On first launch, type the PC address and the PIN. Each new APK installs over the previous one.

## 📦 Build for daily use

```powershell
npm run build
go build -ldflags="-s -w -H windowsgui" -o exodus.exe .
```

To start it with Windows, put a shortcut to `exodus.exe` in `shell:startup` (with "Start in" set to the project folder).

## ⚙️ Configuration

| Variable | Default | Description |
|---|---|---|
| `REMOTE_PIN` | *(required)* | PIN the remote asks for |
| `SKIP_SECONDS` | `85` | How far "skip intro" jumps |
| `SEEK_STEP_SECONDS` | `10` | How far one arrow key press seeks in your player |

## 🛠 Troubleshooting

<details>
<summary><b>The page won't load on my phone</b></summary>

Make sure the PC and phone are on the same network, the network is set to **Private** in Windows, and `APP_URL` has the right IP.

</details>

<details>
<summary><b>Play/pause does nothing</b></summary>

The Crunchyroll tab needs to be in the foreground. Fullscreen fixes it.

</details>

<details>
<summary><b>"Sleep" hibernates instead</b></summary>

Run `powercfg /h off` in an admin terminal.

</details>

<details>
<summary><b>It always says "wrong PIN"</b></summary>

Run `setx REMOTE_PIN 1234` and restart the app.

</details>

## 📁 Project structure

```
├── pc/                     # Windows control (keys, sleep, shutdown, timer)
├── handlers/remote/        # HTTP handlers + phone UI
├── mobile/                 # Android app (Expo + React Native)
├── routes/remote.go        # Remote routes
└── bootstrap/app.go        # Route registration
```

## ⚠️ Security

Built to run **on your home network only**. Do not expose the port to the internet.

---

<div align="center">

Made with 😴 by <b>Nixx</b>

</div>
