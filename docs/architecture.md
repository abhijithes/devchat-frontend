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
| `/chat`, `/chat/:id` | `SelectChat`, `ChatWindow` | `ChatLayout` |

`AppLayout` is around everything except `/`. It opens the login page when there is no session and shows the navigation bar.

## Session

After login, the browser keeps two things in `localStorage`: `token`, and `DEV_CHATX_USER_URD` with the user's `id`, name, email and picture. Use `src/utils/token.ts` to read them. Login and logout load the page again, so every part starts with the right account.

Other keys: `DEV_CHATS_NOTI_SOUND` (notification sound) and `chatSidebarExpanded`.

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
| `["notifications"]` | Notifications |
| `["user", id]` | A profile |
| `["users", ...]` | People found by a search |

Personal tasks (`PersonalTasks.tsx`) keep their data in the component instead.

## Live connection

`SocketBaseContext.tsx` opens one connection with the token and joins the room of the open chat. `ChatWindow.tsx` listens for messages and writes them into the `["messages", roomId]` cache. The server announces a message once it is saved, so sending always goes through `sendMessage` in `src/services/chat-service.ts`.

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

## Browser notifications

`public/sw.js` shows them and opens the right page when one is pressed. `src/utils/usePushSetup.ts` asks for permission after login.

## Tests

Tests are next to the file they cover (`Login.test.tsx`) and use Vitest with Testing Library.

- `renderApp(<Page />)` renders with the router, query client, loader and messages.
- `server.use(http.get(...))` prepares an answer from the server. A request without one fails the test.
- `signIn()` puts a session in place. Some modules read the token when they load, so load those afterwards, as in `ChatWindow.test.tsx`.
- `fakeSocket.receive("event", data)` acts as the server, and `fakeSocket.sent` holds what the app sent.
- `stubLocation()` records where the app wanted to go, because the simulated browser can't change pages.

The simulated browser has no layout, sound or calls. Look at those in a real browser.

## Going live

Vercel builds the app. `vercel.json` sends every address to `index.html`, so the router can handle it.
