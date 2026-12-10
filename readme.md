# Workverse

A 2D virtual office for remote teams — walk around, chat, share screens, and collaborate in real-time.

- 🌐 [Official Website](https://sky-office.co/)
- 🎥 [Concept Video](https://www.youtube.com/watch?v=BpDqGTPh8pc)
- 🐦 Follow us on [Twitter](https://twitter.com/WorkverseApp) for updates
- ☕ Love this project? [Buy me a coffee](https://www.buymeacoffee.com/Workverse)

> Workverse works on all PC browsers. Mobile browsers are currently not supported.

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
Three named zones on the map (Meeting Room A, Meeting Room B, Break Room). Entering a zone automatically sets your status to **In Meeting** and shows a banner notification.

### Invite Links
Share a direct link to your current room via the invite button. Recipients auto-join on page load — no room-browsing required.

### Redesigned Chat
- Message grouping by author with colored avatar initials
- Timestamps on each message group
- Unread count badge on the chat FAB
- Inline emoji picker

### Toast Notifications
Slide-in notifications (top-right) for player join, player leave, and zone entry events — auto-dismiss after 3.5 seconds.

### Player Card
Hover any player on the map to see a floating card with their name, job title, and current status.

### Team Roster Sidebar
A slide-in panel listing all online players grouped by status, with their name and job title. Toggle with the team button (top-right).

### Proximity Chat
Video chat starts automatically when you get close to another player.

### Screen Sharing & Whiteboards
Share your screen or collaborate on an embedded whiteboard from any computer object on the map.

---

## Controls

| Key | Action |
|---|---|
| `W A S D` or Arrow keys | Move |
| `E` | Sit down |
| `R` | Use computer (screen sharing) |
| `Enter` | Open chat |
| `ESC` | Close chat |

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
│       ├── services/     # Network (Nakama client)
│       └── stores/       # Redux slices
├── server/
│   └── nakama/      # Nakama TypeScript server module
│       └── src/
│           ├── index.ts  # RPC functions + match handler registration
│           └── match.ts  # Match loop logic
├── types/           # Shared TypeScript types
└── docker-compose.yml
```

---

## License

This project is licensed under the [MIT License](LICENSE).

If you're using Workverse to power your virtual office, consider [buying me a coffee](https://www.buymeacoffee.com/Workverse) ☕

<img width="259" height="171" alt="image" src="https://github.com/user-attachments/assets/89af8ce2-b743-4945-92f4-fe63e7df9a19" />
