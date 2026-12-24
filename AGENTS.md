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
| `pnpm lint` | ESLint. Fails on new problems only, see below |
| `pnpm typecheck` | TypeScript |
| `pnpm build` | TypeScript and the production build |

## Where things are

| | |
| --- | --- |
| `src/App.tsx` | Providers and all addresses |
| `src/layouts/` | Frames around pages: `AppLayout` (needs a login), `TaskLayout`, `ChatLayout` |
| `src/pages/`, `src/components/` | Screens and their parts |
| `src/contexts/` | Shared state: live connection and notifications, chat list, calls, loader |
| `src/services/` | Functions that call the server |
| `src/constant/constant.ts` | Every server address, as `endpoints` |
| `src/utils/axios.ts` | `api`, the shared request helper |
| `src/theme.css`, `src/dark-palette.ts` | Colors and shared classes such as `input-field` and `input-grad-btn` |
| `src/test/` | Test setup and helpers |

How the parts work together, and what to reuse: `docs/architecture.md`.

## How to write code here

- **Call the server through `api`** from `src/utils/axios.ts`. It adds the token and opens the login page when the session ended. Put the address in `endpoints` and a typed function in `src/services/`, as in `personal-tasks-service.ts`. Older code uses plain axios, `fetch` or `generalHeader`. Don't copy those.
- **Load data with `useQuery`, change it with `useMutation`,** then invalidate the matching key. The keys are listed in `docs/architecture.md`.
- **Show every state:** loading, empty, failed and done. A failed change tells the user with `showSnackBar(message, "error", 3000)`.
- **Hide what a role may not do** with `<CheckUserRole userRole={...}>`. This is for looks only. The server decides.
- **Reuse** `DialogueBox`, `DeleteConfirmation`, `UserIcon`, `GroupIcon`, `Spinner` and `useSnackBar` before making new ones.
- **Style with Tailwind** and the classes in `theme.css`. Check phone width too.
- **Colors turn around by themselves in the dark theme.** Use normal classes (`bg-white text-zinc-700`), no `dark:` and no fixed colors such as `#fff`. Dim the page behind a dialog with `bg-overlay/40`.
- Give new code real types instead of `any`. Use a `<button>` for anything that can be pressed.
- Match the style of the file you are in.

## Watch out

- **Without `VITE_API_URL` and `VITE_SOCKET_URL`, the app talks to the live server.** Set both before `pnpm dev`.
- Everything that starts with `VITE_` is readable by anyone who opens the app. Never put a secret there.
- Logging in and out loads the page again on purpose, so nothing of the last account stays in memory. Use `logout()` from `src/utils/logout.ts`.
- The signed-in user is `getUserPublicInfo()`, with `id`. People that come from the server have `_id`.
- In the messages cache, page 0 holds the newest messages, and each page runs from old to new. Send with `useSendMessage`, not by writing into that cache.
- People can be gone: a task may have no assignee, and someone who removed their account is "Removed user".
- `socket.off("event")` without the handler also removes the listeners of other components.
- `pnpm-lock.yaml` is the only lock file. Don't add a `package-lock.json`.

## Lint

Problems that were there before the checks are listed in `eslint-suppressions.json`. Don't add to that file. After fixing some of them, run `pnpm lint:prune` to take them off the list, and lower `--max-warnings` in `package.json` when a warning is gone.

## Done means

1. A test covers the change. `src/test/helpers.tsx` renders with the usual providers, and `src/test/server.ts` stands in for the server.
2. `pnpm lint`, `pnpm test` and `pnpm build` pass.
3. You looked at the change at phone and desktop width, or say that you couldn't.
4. A new address, query key or setting is in the docs or `.env.example`.

## Git

- Never push to `main`. Work on a branch and open a pull request, where the same checks run.
- Say in the pull request what changes for users, and whether the app or the server has to go live first.
- **This repository is public.** Keep passwords, keys, user data and security problems that aren't fixed yet out of code, commits and pull requests.
