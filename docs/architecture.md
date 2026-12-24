# How the app is built

## From the outside in

`src/main.tsx` starts TanStack Query, Google login and the router. `src/App.tsx` adds the shared state and the pages:

```text
LoaderProvider                 full-screen loader: useLoader()
└ SnackBarContextProvider      short messages: useSnackBar()
  └ UsersInChatProvider        chat list, open chat, who is online: useUsersInChat()
    └ SocketBaseProvider       live connection, notifications: useSocket()
      └ CallProvider           the running call: useCall()
        └ PersonalTasksContextProvider   the personal tasks panel: usePersonalTasks()
```

| Address | Page | Frame |
| --- | --- | --- |
| `/` | `Start` | |
| `/login` | `Login` (sign-up too) | `AppLayout` |
| `/select-project` | `NoProjects` | `TaskLayout` |
| `/project/:id` | `viewproject` | `TaskLayout` |
| `/project/:projectId/viewtickets` | `ViewTaskTable`, which shows `TaskTable` | `TaskLayout` |
| `/profile`, `/viewprofile/:id` | Your own and other people's profile | `TaskLayout` |
| `/settings` | `UserSettingsPage` | `TaskLayout` |
| `/personal-tasks` | `PersonalTasks`, the same as the panel. Reminders link to it | `TaskLayout` |
| `/chat`, `/chat/:id` | `SelectChat`, `ChatWindow` | `ChatLayout` |
| anything else | `NotFound` | `AppLayout` |

`AppLayout` is around everything except `/`. It opens the login page when there is no session and shows the navigation bar. When a page fails, its `ErrorBoundary` shows a message in its place until the address changes. A second one in `main.tsx` is around the whole app.

## Session

After login, the browser keeps two things in `localStorage`: `token`, and `DEV_CHATX_USER_URD` with the user's `id`, name, email and picture. Use `src/utils/token.ts` to read them. Login and logout load the page again, so every part starts with the right account.

Other keys: `DEV_CHATX_THEME`, `DEV_CHATS_NOTI_SOUND` (notification sound) and `chatSidebarExpanded`.

## Theme

`src/utils/theme.ts` keeps the choice (light, dark or like the computer; light until someone chooses) and sets `data-theme` on `<html>`. A small script in `index.html` does the same before the app loads, so the page doesn't flash.

In the dark theme, `src/dark-palette.ts` turns every Tailwind color scale around: white becomes near-black, `zinc-100` becomes `zinc-900` and so on. Normal classes such as `bg-white text-zinc-700` therefore fit both themes without any `dark:` class. Colors written as `#fff` or `rgb(...)` don't change, so avoid them. To dim what is behind a dialog, use `bg-overlay/40`, which stays black.

## Data from the server

```ts
// src/constant/constant.ts
getNotes: (projectId: string) => `${current_url}/projects/${projectId}/notes`,

// src/services/notes-service.ts
export const getNotes = async (projectId: string): Promise<Note[]> => {
    const { data } = await api.get<Note[]>(endpoints.getNotes(projectId));
    return data;
};

// in the component
const { data: notes, isLoading, isError } = useQuery({
    queryKey: ["notes", projectId],
    queryFn: () => getNotes(projectId),
});
```

Keys in use. Invalidate the one that a change affects:

| Key | Data |
| --- | --- |
| `["projects"]` | Projects in the side bar |
| `["project", id]`, `["previewTasks", id]` | One project, and its five most urgent tasks |
| `["tasks", projectId, page, limit, search, sort]` | The task table. `["tasks", projectId]` covers all pages |
| `["taskDetails", id]` | One task with comments |
| `["chatList"]` | Chats |
| `["messages", roomId]`, `["callLogs", roomId]` | An open chat, loaded page by page |
| `["outbox", roomId]` | Your messages that are on their way or weren't sent. Never loaded from the server |
| `["notifications"]` | Notifications |
| `["user", id]` | A profile |
| `["users", ...]` | People found by a search |
| `["accountSettings"]`, `["removalPlan"]` | Active status, and what removing the account would do |

Personal tasks (`PersonalTasks.tsx`) keep their data in the component instead.

## Live connection

`SocketBaseContext.tsx` opens one connection with the token and joins the room of the open chat. `ChatWindow.tsx` listens for messages and writes them into the `["messages", roomId]` cache. The server announces a message once it is saved, so sending always goes through `useSendMessage` in `src/components/chat-window/`. It shows the message at once, puts the saved one in its place, and keeps a failed one with **Try again** and **Remove**. Your own messages arrive live too, for your other tabs, so `putMessage` skips what is already there.

After a lost connection, the app joins the open chat again and loads messages, chats and notifications once more.

To listen in a component:

```ts
useEffect(() => {
    const onRead = (data: { roomId: string }) => { /* ... */ };
    socket.on("messages_read", onRead);
    return () => { socket.off("messages_read", onRead); };
}, [socket]);
```

Always pass the handler to `off`. Without it, listeners of other components are removed too.

## Calls

`CallContext.tsx` holds the whole call: `idle`, `calling`, `ringing`, `connecting`, `active`, `ended`. The sound goes directly between the two browsers with WebRTC, and the live connection only sets the call up. `CallOverlay.tsx` shows it on every page.

Every call ends in `finish()`, which saves it. Both sides save the same call under one `callId`, and the chat lists it once, from this person's side. When the connection breaks, the call waits ten seconds for it to come back. `call:handled` stops the ringing in your other tabs.

## Browser notifications

`public/sw.js` shows them and opens the right page when one is pressed. `src/utils/usePushSetup.ts` asks for permission after login.

## Tests

Tests are next to the file they cover (`Login.test.tsx`) and use Vitest with Testing Library.

- `renderApp(<Page />)` renders with the router, query client, loader and messages.
- `server.use(http.get(...))` prepares an answer from the server. A request without one fails the test.
- `signIn()` puts a session in place. Some modules read the token when they load, so load those afterwards, as in `ChatWindow.test.tsx`.
- `fakeSocket.receive("event", data)` acts as the server, and `fakeSocket.sent` holds what the app sent.
- `stubLocation()` records where the app wanted to go, because the simulated browser can't change pages.

The simulated browser has no layout, colors or sound, and `CallContext.test.tsx` uses a stand-in for WebRTC. Look at those in a real browser.

## Going live

Vercel builds the app. `vercel.json` sends every address to `index.html`, so the router can handle it.
