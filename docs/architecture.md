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
| `/forgot-password` | `ForgotPassword` | `AppLayout` |
| `/select-project` | `NoProjects` | `TaskLayout` |
| `/project/:id` | `viewproject` | `TaskLayout` |
| `/project/:projectId/viewtickets` | `ViewTaskTable`, which shows `TaskTable` | `TaskLayout` |
| `/profile`, `/viewprofile/:id` | Your own and other people's profile | `TaskLayout` |
| `/settings` | `UserSettingsPage` | `TaskLayout` |
| `/personal-tasks` | `PersonalTasks`, the same as the panel. Reminders link to it | `TaskLayout` |
| `/chat`, `/chat/:id` | `SelectChat`, `ChatWindow` | `ChatLayout` |
| anything else | `NotFound` | `AppLayout` |

`AppLayout` is around everything except `/`. It opens the login page when there is no session, except on its `OPEN_PAGES`, and shows the navigation bar. When a page fails, its `ErrorBoundary` shows a message in its place until the address changes. A second one in `main.tsx` is around the whole app.

Every page is a file of its own, loaded when it is opened for the first time. The panel with the personal tasks and the list of emojis are too. When a new version has replaced those files, `main.tsx` loads the app again, once.

## Session

After login, the browser keeps two things in `localStorage`: `token`, and `DEV_CHATX_USER_URD` with the user's `id`, name, email and picture. Use `src/utils/token.ts` to read and save them. Login and logout load the page again, so every part starts with the right account.

A new password ends every session of the account. The server answers with a new one for this browser, so pass that answer to `saveSession`. Requests and the live connection read the token each time they need it. Other devices get the login page.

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
| `["tasks", projectId, { page, limit, search, sort }]` | The task table. `["tasks", projectId]` covers all pages |
| `["newTask", projectId]` | What the form for a new task starts with: the people and the next ID |
| `["taskDetails", id]` | One task with comments |
| `["chatList"]` | Chats |
| `["messages", roomId]`, `["callLogs", roomId]` | An open chat, loaded page by page |
| `["boards", roomId]` | The whiteboards of a chat, with who is on them. `board:people` keeps that up to date |
| `["groupCalls"]` | The calls that run now in your groups. `call:group` keeps it up to date |
| `["messageSearch", roomId or "all", words]` | What a search found, page by page |
| `["outbox", roomId]` | Your messages that are on their way or weren't sent. Never loaded from the server |
| `["spokenLines", notesId]` | Everything that was said in a call with notes. The summary comes with `["callLogs", roomId]` |
| `["githubCard", owner, repo, kind, number]` | What a link to GitHub leads to |
| `["notifications"]` | Notifications |
| `["user", id]` | Your own profile, with what is being typed into it |
| `["publicProfile", id]` | A profile as others see it |
| `["users", ...]` | People found by a search |
| `["accountSettings"]`, `["removalPlan"]` | Active status, and what removing the account would do |

Personal tasks keep their data in `usePersonalTaskList` instead.

## The chat window

`ChatWindow.tsx` only puts the parts of `src/components/chat-window/` together:

| Part | Does |
| --- | --- |
| `useChatMessages` | Loads messages and calls, and listens for new ones |
| `useSendMessage` | Sends, and keeps what wasn't sent |
| `useEditMessage`, `useDeleteMessage` | In `useMessageActions.ts`. Shown at once, taken back when they fail |
| `MessageToolbar`, `MessageMenu` | What can be done with a message. On a wide screen: three buttons beside it. On a phone: one sheet with the emojis on top |
| `useMessageTouch` | Fingers on a message: `useLongPress` opens the menu, `useSwipeToReply` starts a reply |
| `ReplyStrip`, `Quote` | The message that is being answered, above the field and in the answer |
| `Reactions`, `ReactionPicker`, `WhoReacted` | The emojis under a message, picking one, and who chose which |
| `useMentionList`, `MentionList`, `NamesInField` | The people to choose from after an `@`, and the color of their names while writing |
| `useUnreadMention`, `FloatingButtons` | The round buttons above the field, to a mention and to the newest message |
| `useJumpToMessage` | Goes to one message: `/chat/:id?message=...`, made with `messageLink` |
| `useTypingUsers`, `useTellTyping` | Who is writing |
| `messageCache.ts` | The only place that changes the loaded messages |
| `ChatHeader`, `ChatTimeline`, `MessageInput` | What you see, from top to bottom |

A reply keeps only the id of the message it answers. The server looks up the words each time, and `messageCache.ts` does the same for live changes: an edit also changes the quotes of that message, and a delete leaves `isDeleted` in them. `quoteOf` makes the same quote from a loaded message, for the strip and for what is on its way.

Each person has one reaction per message. `useReact` shows it at once, and the server's `message_reactions` then brings everyone's.

**Mentions** are plain text: `@` and the whole name. The server decides who is mentioned, and sends `mentions` and `mentionsEveryone` with the message. `src/utils/mentions.ts` has the same rules, for the colors before it has answered. `unreadMention` of a chat is the oldest message that names you and is still unread. The chat list shows it as an `@`.

## Tasks from messages

Someone who manages a project can make a chat message into a task. The parts are in `src/components/message-task/`: the form (`CreateTaskDialog`), the tag under the message (`TaskTag`), the task beside the chat (`TaskPanel`) and the way back from a task to its message (`TaskSourceCard`, shown in `DetailedTaskView`). The form and the open task are in the address (`?createTask=<message>`, `?task=<task>`, read by `useChatPanels`), so a phone's back button closes them.

People in the chat and people in the project are often not the same. The server decides what each of them learns: `message.task.id` is null for someone who isn't in the project, and `task.source.canOpen` is false for someone who isn't in the chat. `message_task` tells an open chat that a message got a task or lost it.

## Forwarding

**Forward** in a message's menu opens `ForwardDialog` (in `src/components/chat-window/`) with the other chats of this person. It is in the address too (`?forward=<message>`, read by `useChatPanels`). The server makes the new messages and names neither the writer nor the first chat, so the app only gets `isForwarded` and shows "Forwarded" on top. Such a message can be deleted, but not edited.

## Group details

Pressing a group's name in the chat opens `src/components/group-details/`: the members, and for admins renaming, adding, and a menu on each person (`MemberActions`) for making them an admin, taking that back, and removing them. `ChatLayout` shows it: over the chat on a phone, in place of the chat list on a wide screen. The address holds what is open (`?details=members` or `?details=add`, read by `useGroupDetails`), so a phone's back button closes it.

Every change goes through `useGroupChange`, which loads `["chatList"]` again. The server tells everyone else in the group with `chat_list_changed`, and their app does the same. Someone who is taken out while the group is open goes back to the list. The panel only hides what a member may not do. The server decides.

## GitHub cards

The first link to a pull request or an issue in a message gets a card (`src/components/github-cards/`). `githubLink.ts` finds it, and writes it short everywhere else, such as "shop-app#214". The server asks GitHub and keeps the answer for ten minutes, so the app never talks to GitHub itself. It only sees what is public. Everything else gets a card with a lock, which still opens the link.

## Search

The parts are in `src/components/message-search/`. `ChatLayout` shows the panel like the group details: over a phone, and in place of the chat list on a wide screen. The address holds the whole search (`?find=chat` or `all`, `q`, and `hit` for the result that is open, read by `useMessageSearch`), so a phone's back button goes from a message to the results, and from there to the chat. `show` opens a result with `?message=`, which `useJumpToMessage` follows. While a result is open, the panel stays beside the chat on a wide screen. A phone hides it and shows `SearchSteps` in place of the chat's name.

The server searches, in your own chats only, and cuts long messages around the match.

## Live connection

`SocketBaseContext.tsx` opens one connection with the token and joins the room of the open chat. `useChatMessages` listens for messages and writes them into the `["messages", roomId]` cache. The server announces a message once it is saved, so sending always goes through `useSendMessage` in `src/components/chat-window/`. It shows the message at once, puts the saved one in its place, and keeps a failed one with **Try again** and **Remove**. Your own messages arrive live too, for your other tabs, so `putMessage` in `messageCache.ts` skips what is already there.

When the server itself closes the connection, the session has ended or was replaced: the app connects once more with the saved token, and if that is refused, the login page opens.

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

A tab has one call at a time, between two people or in a group. `CallContext.tsx` only puts the parts of `src/contexts/call/` together:

| Part | Does |
| --- | --- |
| `useRunningCall` | What both kinds share: the state (`idle`, `calling`, `ringing`, `connecting`, `active`, `ended`), the microphone, muting, and waiting for a lost connection |
| `usePrivateCall` | Two people: ringing, answering, hanging up, and saving the call. Both sides save it under one `callId`, and the chat lists it once |
| `useGroupCall` | Groups: starting, joining, leaving, and the list of calls that run now (`["groupCalls"]`). The server saves these |
| `useOpenedCall` | Someone who pressed the notification of a call: answers or joins it, or says that it is over |
| `sound.ts` | What carries the sound: the `CallSound` that the rest of the app knows, and `joinSound`, which chooses |
| `liveKitSound.ts` | Sound over LiveKit. The only file that knows LiveKit, and its code is only loaded for a call |
| `directSound.ts` | Sound straight between two browsers, for when the server has no LiveKit. Many networks don't allow this. The side that called looks for a new way when the connection is lost |

After a call was accepted, both sides ask the server how the sound travels (`getCallSound`). To change from LiveKit to another service, write a file beside `liveKitSound.ts` and choose it in `joinSound`. The server has the other half in `services/call/`.

The tab that has the call says `call:attach` after every reconnect. Otherwise the server gives the call up after 15 seconds. Every state ends by itself, so no call can wait forever.

In `src/components/call/`, `CallOverlay` shows the call on every page: `CallScreen` in front of everything, or `SmallCall` as a bar beside it. `GroupCallBar` is on top of a group's chat while a call runs there.

## Notes of calls

Someone in a call can ask for notes: text, a short summary and suggested tasks. They are on only while everyone in the call has agreed. The server keeps count of that and tells the app with `notes:state`.

In `src/contexts/call/`:

| Part | Does |
| --- | --- |
| `useCallNotes` | Asking, answering and stopping. While notes are on, it sends what this person says |
| `listener.ts` | Records this person's own microphone. Nobody else's: their browsers do that. So the notes know who spoke, and they work whatever carries the sound of the call |
| `pieces.ts` | Where one piece ends: in a pause, and after 27 seconds at most. Silence isn't sent, because the service costs by the second |

`public/listen.worklet.js` measures how loud it is. It is no timer in the page, because browsers slow those down in the background. A muted microphone gives silence, so nothing said then is recorded.

In `src/components/call-notes/`, `NotesDialog` says what notes mean before someone agrees. It names the service that gets the sound, so change `SERVICE` there together with the server. `NotesSign` and `NotesMark` show everyone in the call that notes are taken. `CallNotesCard` is below the call in the chat, with a `SuggestedTask` for each task. **Add** opens the same form as a task from a message (`?addTask=<suggestion>`), filled in with what was said, and `SpokenTextDialog` has the whole text (`?callText=<notes>`). The server decides who may do what, and announces changes with `call_notes`.

## Whiteboards

A chat can have several boards, on which everyone in it draws at once. The board itself is [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT license), which is large, so it is only loaded when someone opens one. The parts are in `src/components/board/`:

| Part | Does |
| --- | --- |
| `BoardPanel` | The board over everything else, with the bar on top. It is in the address (`?board=<id>`, or `latest`, read by `useChatPanels`), so a phone's back button closes it |
| `BoardMenu`, `BoardPeople`, `BoardCall` | In that bar: the boards of the chat and what can be done with this one, who is there, and the call |
| `BoardButton`, `BoardBar` | In the chat: opening the latest board, and joining others who are on one |
| `BoardCanvas` | The only file that knows Excalidraw, with `board.css` for its colors and `BoardPictures` for its pictures |
| `boardMotion.ts`, `BoardPointers` | Move what others draw, and their pointers, from one update to the next |
| `BoardSync` | Keeps the board the same on every screen. Knows nothing of Excalidraw or React |
| `boardChanges.ts` | What changed about one element, and putting that on another copy. The server has the same rules |

**Syncing:** `BoardSync` remembers what the server has. Whenever something moves on the canvas, it compares the two and sends what is newer here, up to 20 times a second. It doesn't wait for the answer to the message before, because then someone far from the server would only send three or four times a second. When someone else was faster, it starts again from what the server has. After a lost connection it does the same. Every element has a `version`, and the higher one counts on every screen. Someone who leaves a board with something unsent stays in the background until it is sent.

**Smooth movements:** 20 updates a second still look like jumps, so `BoardMotion` shows the way between two of them, at the speed of the screen. Each of these steps has the `version` of the update that it leads to and a higher `versionNonce`, so it never counts as something new to send. A press on the board first puts everything where it is going. The pointers are plain elements above the board that the browser moves by itself. Excalidraw would draw its whole upper layer again for each step.

**Undo** only takes back what this person did. That is what `CaptureUpdateAction.NEVER` is for.

**Pictures** are uploaded like other files, and the board gets their link. Excalidraw shrinks them to 1440 pixels before that.

**Fonts** are in `public/board/fonts`, copied from `node_modules/@excalidraw/excalidraw/dist/prod/fonts` without `Xiaolai`. That one is for Chinese, has 13 MB, and comes from Excalidraw's own address when it is needed. Copy them again after an update: their names change with it.

While a board covers the chat (`boardShown.ts`), the call moves into its bar, and new messages count as unread until it is closed.

## Browser notifications

`public/sw.js` shows them and opens the right page when one is pressed. When DevChat is open already, it sends the address to `useNotificationClicks`, because loading the page again would end a call.

`src/utils/usePushSetup.ts` asks for permission after login. It signs the browser up, tries again when that fails, and repeats it when someone comes back after an hour, because phones keep the app open for days and browsers can drop a sign-up. An iPhone only asks after a press, and only in a DevChat that is on the Home Screen, so `NotificationOffer` above the chat list and `NotificationSetting` in the settings have a button. The server says which key to use (`getPushKey`).

**Each chat has one notification,** with the picture and name of the person or group, how many messages are unread and the newest five. The server sends all of it with every message (its `docs/api.md` has the fields), so `sw.js` only replaces what is there. It draws the picture round, or the first letter in the color that `Avatar` gives the name. `useChatMessages` takes the notification away when someone looks at the chat, and the server when they do on another device. Safari ignores the picture and doesn't replace notifications, so it shows each message by itself.

**DevChat can be open without anyone looking.** `src/utils/looking.ts` knows: its tab is in view, and someone touched the mouse, keyboard or screen in the last two minutes. `SocketBaseContext` tells the server, which then sends messages to the phone too. A computer goes on making its own sound, so it also tells the server the address of its push messages, to be left out. A phone puts the app to sleep, so there the notification makes the sound and the app doesn't.

**Calls while DevChat is closed** come as a notification with Answer and Decline, or only a press on an iPhone. The browser makes one sound for each, so `sw.js` shows it again every eight seconds while it rings. Nothing is shown where DevChat is in view, except in Safari, where Apple requires it. Pressing it opens the chat with `?call=<id>`, and with `&answer=1` for Answer. `useOpenedCall` asks the server for the call with `call:ready`. Declining needs no page: `sw.js` sends the token from the message to the server. A web app can't open a call screen by itself on a locked phone.

The icons in `public/` are drawn from `dev-tp.svg`. Android needs PNG files, and one with room around it that it can cut to its own shape.

## Tests

Tests are next to the file they cover (`Login.test.tsx`) and use Vitest with Testing Library.

- `renderApp(<Page />)` renders with the router, query client, loader and messages.
- `server.use(http.get(...))` prepares an answer from the server. A request without one fails the test.
- `signIn()` puts a session in place. Some modules read the token when they load, so load those afterwards, as in `ChatWindow.test.tsx`.
- `fakeSocket.receive("event", data)` acts as the server, and `fakeSocket.sent` holds what the app sent.
- `stubLocation()` records where the app wanted to go, because the simulated browser can't change pages.

`BoardCanvas.test.tsx` runs the real Excalidraw on a canvas that draws nothing.

The simulated browser has no layout, colors or sound, and `CallContext.test.tsx` uses stand-ins for WebRTC and LiveKit. Look at those in a real browser.

## Going live

Vercel builds the app. `vercel.json` sends every address to `index.html`, so the router can handle it.
