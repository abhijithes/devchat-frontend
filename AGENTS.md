# DevChat app

The app of DevChat, a chat and project manager for developers.
React 19, TypeScript, Vite, Tailwind 4, TanStack Query 5, React Router 7, Socket.IO client. Node 22, **pnpm** (not npm).
The server is a separate repository, `devchat-backend`. Its `docs/api.md` describes every route and live event.

## Commands

| | |
| --- | --- |
| `pnpm dev` | Start on http://localhost:5173 (needs `.env`, see `README.md`) |
| `pnpm test`, `pnpm test:watch` | Tests, in a simulated browser |
| `pnpm vitest run src/pages/Login.test.tsx` | One test file |
| `pnpm lint` | ESLint. Any error or warning fails |
| `pnpm typecheck` | TypeScript |
| `pnpm build` | TypeScript and the production build |

## Where things are

| | |
| --- | --- |
| `src/App.tsx` | Providers and all addresses |
| `src/layouts/` | Frames around pages: `AppLayout` (needs a login), `TaskLayout`, `ChatLayout` |
| `src/pages/`, `src/components/` | Screens and their parts. A large screen has a folder of its own in `components/`: `chat-window`, `board`, `call-notes`, `project`, `TaskTable`, `profile`, `personal-tasks` |
| `src/contexts/` | Shared state: live connection and notifications, chat list, calls, loader |
| `src/services/` | One typed function for every request to the server |
| `src/types/` | What the server sends and gets |
| `src/constant/constant.ts` | Every server address, as `endpoints` |
| `src/utils/axios.ts` | `api`, the shared request helper |
| `src/theme.css`, `src/dark-palette.ts` | Colors and shared classes such as `input-field` and `input-grad-btn` |
| `src/test/` | Test setup and helpers |

How the parts work together, and what to reuse: `docs/architecture.md`.

## How to write code here

- **Call the server only from `src/services/`,** through `api` from `src/utils/axios.ts`. It adds the token and opens the login page when the session ended. Put the address in `endpoints` and a typed function in the service, as in `project-service.ts`.
- **Load data with `useQuery`, change it with `useMutation`,** then invalidate the matching key. The keys are listed in `docs/architecture.md`.
- **Show every state:** loading, empty, failed and done. A failed change tells the user with `showSnackBar(message, "error", 3000)`. `errorMessage(error, fallback)` gives what the server said.
- **Hide what a role may not do** with `<CheckUserRole userRole={...}>`. This is for looks only. The server decides.
- **Reuse** `DialogueBox`, `DvcSideBar`, `DeleteConfirmation`, `UserIcon` (opens the profile), `Avatar` (only shows), `Spinner` and `useSnackBar` before making new ones.
- **Style with Tailwind** and the classes in `theme.css`. Check phone width too.
- **Colors turn around by themselves in the dark theme.** Use normal classes (`bg-white text-zinc-700`), no `dark:` and no fixed colors such as `#fff`. Dim the page behind a dialog with `bg-overlay/40`.
- **Types are strict.** No `any`, and no `!` or `as` to silence an error that is real.
- **Use a `<button>` for what can be pressed and a `<Link>` for what opens a page.** An icon alone needs an `aria-label`.
- **Load a new page with `lazy()`** in `src/App.tsx`, and so any large package that few people need.
- When a component does several jobs or passes about 250 lines, move parts and hooks into files beside it.
- Match the style of the file you are in.

## Watch out

- **Without `VITE_API_URL` and `VITE_SOCKET_URL`, the app talks to the live server.** Set both before `pnpm dev`.
- Everything that starts with `VITE_` is readable by anyone who opens the app. Never put a secret there.
- Logging in and out loads the page again on purpose, so nothing of the last account stays in memory. Use `logout()` from `src/utils/logout.ts`.
- The signed-in user is `getUserPublicInfo()`, with `id`. People that come from the server have `_id`.
- In the messages cache, page 0 holds the newest messages, and each page runs from old to new. Send with `useSendMessage`, not by writing into that cache.
- People can be gone: a task may have no assignee, and someone who removed their account is "Removed user".
- `socket.off("event")` without the handler also removes the listeners of other components.
- `public/board/fonts` is a copy from `@excalidraw/excalidraw`. After updating that package, copy it again (`docs/architecture.md`, "Whiteboards").
- `pnpm-lock.yaml` is the only lock file. Don't add a `package-lock.json`.

## Done means

1. A test covers the change. `src/test/helpers.tsx` renders with the usual providers, and `src/test/server.ts` stands in for the server.
2. `pnpm lint`, `pnpm test` and `pnpm build` pass.
3. You looked at the change at phone and desktop width, or say that you couldn't.
4. A new address, query key or setting is in the docs or `.env.example`.

## Git

- Never push to `main`. Work on a branch and open a pull request, where the same checks run.
- Say in the pull request what changes for users, and whether the app or the server has to go live first.
- **This repository is public.** Keep passwords, keys, user data and security problems that aren't fixed yet out of code, commits and pull requests.
