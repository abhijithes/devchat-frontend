import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const API = "http://api.test/api";

// What the app asks for on every page. A test adds its own answers with server.use(...).
export const server = setupServer(
    http.get(`${API}/chat/chat-list`, () => HttpResponse.json({ chats: [] })),
    http.get(`${API}/projects/projectNames`, () => HttpResponse.json({ projects: [], assignedProjects: [] })),
    http.get(`${API}/notifications/`, () => HttpResponse.json({ notifications: [] })),
    http.get(`${API}/call/call-log/:roomId`, () => HttpResponse.json({ callLogs: [], nextCursor: null, hasMore: false })),
    http.get(`${API}/call/groups`, () => HttpResponse.json({ calls: [] })),
    http.get(`${API}/board/room/:roomId`, () => HttpResponse.json({ boards: [] })),
    http.patch(`${API}/message/markasread`, () => HttpResponse.json({ success: true, updated: [] }))
);
