# Workverse

A 2D virtual office for remote teams — walk around, chat, share screens, and collaborate in real-time.


> Workverse runs in the browser, on computers and phones. Phones get an on-screen joystick. A computer is better for sharing your screen.

---

## Built With

| Technology | Purpose |
|---|---|
| [Phaser 3](https://github.com/photonstorm/phaser) | 2D game engine |
| [Nakama](https://heroiclabs.com/nakama/) | Multiplayer backend (match state, storage, RPC) |
| [React / Redux Toolkit](https://github.com/facebook/react) | UI & global state |
| [PeerJS](https://github.com/peers/peerjs) | WebRTC video/screen sharing |
| [TypeScript](https://github.com/microsoft/TypeScript) | Client + server |
| [Docker](https://www.docker.com/) | Nakama server container |

---

## Features

### Player Status System
Set your availability — **Available**, **Busy**, **In Meeting**, **Away**, or **Do Not Disturb** — shown as a colored badge on your character and visible to everyone in the room. Status changes automatically when you enter a Meeting Zone or go idle for 5 minutes.

### Persistent Profiles
Your name and job title are saved to Nakama's storage engine and restored automatically on every login.

### Meeting Zones
Named rooms on the map, such as Meeting Room A. Entering one shows a banner and sets your status to **In Meeting**, unless you are on **Do Not Disturb**.

### Teams
Make a team and share its code so others can join. Each team has its own offices, chat, meetings and settings.

### Office Studio
Build your own office: rooms, desks, chairs, plants and more. Ready-made maps are included too.

### Invite Links
Copy a link to the office you are in from the **More** menu. People who open it go to the same office.

### Chat
- **Office chat:** messages to everyone in the office you are in, with an emoji picker and an unread count
- **Messages:** team channels and direct messages, with reactions, replies, editing, mentions, search and pins

### Toast Notifications
Short notes for things such as people joining or leaving and messages that could not be sent. They close after 3.5 seconds.

### Player Card
Point at any person on the map to see their name, job title and status. Click them to keep the card open.

### Team Roster Sidebar
A panel listing everyone online, grouped by status, with their name and job title.

### Video Calls
Walk up to someone, within two tiles, and press `T` or choose **Call**. The call starts when they accept. It carries on if you walk away, and ends when one of you cuts it.

### Screen Sharing & Whiteboards
Share your screen from a computer on the map, or draw together on a whiteboard.

---

## Controls

| Key | Action |
|---|---|
| `W A S D` or Arrow keys | Move |
| `E` | Sit down |
| `R` | Use a computer or whiteboard |
| `T` | Call the person next to you |
| `Enter` | Open office chat |
| `ESC` | Close office chat |

---

## Prerequisites

- [Node.js](https://nodejs.org/en/) + [Yarn](https://yarnpkg.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for the Nakama server)

---

## Getting Started

**1. Clone the repo**

```bash
git clone https://github.com/fabiomughilan/Workverse.git
cd Workverse
```

**2. Start the Nakama server**

```bash
docker compose up -d
```

Nakama runs at `http://localhost:7350`. The admin console is at `http://localhost:7351`.

**3. Start the client**

```bash
cd client
yarn
yarn dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

**4. (Optional) Build the Nakama server module**

```bash
cd server/nakama
yarn
yarn build
```

Then restart the Docker container to pick up the new module.

---

## Project Structure

```
workverse/
├── client/          # Vite + React + Phaser frontend
│   └── src/
│       ├── characters/   # MyPlayer, OtherPlayer sprites
│       ├── components/   # React UI components
│       ├── scenes/       # Phaser scenes + meeting zones
│       ├── landing/      # Landing page
│       ├── services/     # Network (Nakama client)
│       ├── stores/       # Redux slices
│       ├── studio/       # Office Studio: layouts, objects, drawing
│       └── web/          # Video calls and screen sharing
├── server/
│   └── nakama/      # Nakama TypeScript server module
│       └── src/
│           ├── index.ts     # RPC functions + match handler registration
│           ├── match.ts     # Match loop logic
│           ├── teams.ts     # Teams and roles
│           ├── chat.ts      # Channels and reactions
│           └── meetings.ts  # Meetings
├── types/           # Shared TypeScript types
└── docker-compose.yml
```

---

## License

Copyright (c) 2025-2026 Fabio Mughilan. All rights reserved. See [LICENSE](LICENSE).

Some parts come from other projects and keep their own licences. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

