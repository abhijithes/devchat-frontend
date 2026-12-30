# DevChat

A chat and project manager for developers: projects, tasks, private and group chats, code review in chat, voice calls, notifications and a personal to-do list.

This is the app. The server is a separate repository.

## Run it on your computer

You need Node 22 or newer and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
cp .env.example .env
pnpm dev
```

It opens on http://localhost:5173 and expects the server on port 5001.

| Setting in `.env` | For |
| --- | --- |
| `VITE_API_URL` | The server's address, ending in `/api` |
| `VITE_SOCKET_URL` | The server's address for the live connection |
| `VITE_GOOGLE_CLIENT_ID` | The Google button. The same id as on the server |
| `VITE_VAPID_PUBLIC_KEY` | Not needed: the app asks the server for the public key of notifications. Only used with a server that doesn't tell it |

Always set the first two. Without them, the app uses the live server.

## Work on it

```bash
pnpm test       # tests
pnpm lint       # code rules
pnpm build      # types and production build
```

The same checks run on every pull request.

- [How the app is built](docs/architecture.md)
- [AGENTS.md](AGENTS.md): conventions, for people and AI assistants. `CLAUDE.md` only points to it.
