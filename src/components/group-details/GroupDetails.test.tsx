import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { me, renderApp, signIn } from "../../test/helpers";
import { API, server } from "../../test/server";
import { fakeSocket } from "../../test/socket";

signIn();
const { UsersInChatProvider } = await import("../../contexts/chatListContext");
const { SocketBaseProvider } = await import("../../contexts/SocketBaseContext");
const { CallProvider } = await import("../../contexts/CallContext");
const { default: ChatWindow } = await import("../../pages/chats-window/ChatWindow");
const { default: ChatLayout } = await import("../../layouts/ChatLayout");

const person = (_id: string, firstName: string, lastName: string) => ({
    _id,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}@example.com`,
});
const asha = person(me.id, "Asha", "Nair");
const ben = person("u-ben", "Ben", "Roy");
const cara = person("u-cara", "Cara", "Lee");
const dan = person("u-dan", "Dan", "Fox");
const eva = person("u-eva", "Eva", "Sen");

const render = (path = "/chat/room-g") =>
    renderApp(
        <UsersInChatProvider>
            <SocketBaseProvider>
                <CallProvider>
                    <Routes>
                        <Route element={<ChatLayout />}>
                            <Route path="/chat" element={<p>Select a Chat</p>} />
                            <Route path="/chat/:id" element={<ChatWindow />} />
                        </Route>
                    </Routes>
                </CallProvider>
            </SocketBaseProvider>
        </UsersInChatProvider>,
        path
    );

const panel = () => screen.findByRole("region", { name: "Group details" });
// The chat list has buttons with the same name.
const headerButton = async (name = "Team") => within(await screen.findByRole("heading", { name })).getByRole("button");
const openPanel = async () => {
    render();
    await userEvent.click(await headerButton());
    return within(await panel());
};
const press = (name: string | RegExp, place: { getByRole: typeof screen.getByRole } = screen) =>
    userEvent.click(place.getByRole("button", { name }));

describe("the details of a group", () => {
    let group: { name: string; members: object[]; admins: string[] };
    let isListed: boolean;
    let requests: unknown[];

    beforeEach(() => {
        signIn();
        // In the order they joined: whoever makes a group is the last one in it at first.
        group = { name: "Team", members: [cara, ben, asha], admins: [me.id] };
        isListed = true;
        requests = [];

        const base = `${API}/chat/room-g`;
        server.use(
            http.get(`${API}/chat/chat-list`, () => {
                const shared = { unreadCount: 0, hasUnread: false };
                const team = { _id: "room-g", type: "group", ...shared, ...group };
                const withDan = { _id: "room-d", type: "private", ...shared, members: [dan], admins: [] };
                return HttpResponse.json({ chats: isListed ? [team, withDan] : [withDan] });
            }),
            http.get(`${API}/message/get-messages/:id`, () => HttpResponse.json({ messages: [], nextCursor: null, hasMore: false })),
            http.get(`${API}/users/searchUser/:id`, () => HttpResponse.json([ben, eva])),
            http.patch(`${base}/rename`, async ({ request }) => {
                const body = (await request.json()) as { name: string };
                requests.push(body);
                group.name = body.name;
                return HttpResponse.json({});
            }),
            http.patch(`${base}/add-member`, async ({ request }) => {
                requests.push(await request.json());
                group.members = [...group.members, dan, eva];
                return HttpResponse.json({});
            }),
            http.delete(`${base}/remove-member`, async ({ request }) => {
                requests.push(await request.json());
                group.members = [cara, asha];
                return HttpResponse.json({});
            }),
            http.patch(`${base}/:change`, async ({ request, params }) => {
                const { memberId } = (await request.json()) as { memberId: string };
                requests.push([params.change, memberId]);
                group.admins =
                    params.change === "make-admin" ? [...group.admins, memberId] : group.admins.filter((id) => id !== memberId);
                return HttpResponse.json({});
            }),
            http.post(`${base}/leave`, () => {
                requests.push("leave");
                isListed = false;
                return HttpResponse.json({});
            })
        );
    });

    it("open from the group's name, with you and the admins first, and close again", async () => {
        const details = await openPanel();
        expect(screen.getAllByText("3 members")).toHaveLength(2);
        expect(details.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
            "AAsha Nair (you)Adminasha@example.com",
            "BBen Royben@example.com",
            "CCara Leecara@example.com",
        ]);
        await press("Close group details");
        expect(screen.queryByRole("region", { name: "Group details" })).toBeNull();
        expect(await headerButton()).toBeTruthy();
    });

    it("offer a member only to leave", async () => {
        group.admins = ["u-ben"];
        const details = await openPanel();
        expect(details.getByText("Ben Roy").parentElement?.textContent).toBe("Ben RoyAdmin");
        for (const name of ["Edit the group name", "Add people", /^Options/]) {
            expect(details.queryByRole("button", { name })).toBeNull();
        }
        await press("Leave group", details);
        expect(screen.getByRole("alertdialog", { name: "Leave Team?" }).textContent).not.toMatch(/become the admin/);
    });

    it("let an admin change the name", async () => {
        const details = await openPanel();
        await press("Edit the group name", details);
        const field = details.getByLabelText("Group name");
        await userEvent.clear(field);
        expect(details.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
        await userEvent.type(field, "  Launch team {Enter}");

        await screen.findByRole("heading", { name: "Launch team" });
        await waitFor(() => expect(details.queryByLabelText("Group name")).toBeNull());
        expect(requests).toEqual([{ name: "Launch team" }]);
    });

    it("keep what was typed when the name can't be changed, and say why", async () => {
        server.use(
            http.patch(`${API}/chat/room-g/rename`, () =>
                HttpResponse.json({ message: "Only group admins can do this" }, { status: 403 })
            )
        );
        const details = await openPanel();
        await press("Edit the group name", details);
        await userEvent.type(details.getByLabelText("Group name"), " 2{Enter}");
        await screen.findByText("Only group admins can do this");
        expect(details.getByLabelText<HTMLInputElement>("Group name").value).toBe("Team 2");
    });

    it("let an admin add people they know and people they search for, together", async () => {
        const details = await openPanel();
        await press("Add people", details);
        // Dan is in another chat. Ben is in this group already.
        await userEvent.click(await details.findByRole("checkbox", { name: /Dan Fox/ }));
        expect(details.queryByRole("checkbox", { name: /Ben Roy/ })).toBeNull();

        await userEvent.type(details.getByRole("searchbox"), "e");
        await userEvent.click(await details.findByRole("checkbox", { name: /Eva Sen/ }));
        expect(details.queryByRole("checkbox", { name: /Ben Roy/ })).toBeNull();
        await press("Add 2 people", details);

        await screen.findByText("2 people were added");
        await waitFor(() => expect(screen.getAllByText("5 members")).toHaveLength(2));
        expect(requests).toEqual([{ memberList: ["u-dan", "u-eva"] }]);
    });

    it("ask an admin before removing someone", async () => {
        const details = await openPanel();
        const choose = async (option: string) => {
            await press("Options for Ben Roy", details);
            await press(option, within(screen.getByRole("dialog", { name: "Options for Ben Roy" })));
        };
        await choose("Remove from group");
        const dialog = within(screen.getByRole("alertdialog", { name: "Remove Ben Roy?" }));
        await press("Cancel", dialog);
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(requests).toEqual([]);

        await choose("Remove from group");
        await press("Remove", within(screen.getByRole("alertdialog")));
        await screen.findByText("Ben Roy was removed");
        await waitFor(() => expect(details.queryByText("Ben Roy")).toBeNull());
        expect(requests).toEqual([{ memberId: "u-ben" }]);
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("let an admin make someone an admin, and take it back", async () => {
        const details = await openPanel();
        const role = () => details.getByText("Ben Roy").parentElement?.textContent;
        const choose = async (option: string, question: string, answer: string) => {
            await press("Options for Ben Roy", details);
            await press(option);
            await press(answer, within(screen.getByRole("alertdialog", { name: question })));
        };
        expect(role()).toBe("Ben Roy");

        await choose("Make admin", "Make Ben Roy an admin?", "Make admin");
        await screen.findByText("Ben Roy is now an admin");
        await waitFor(() => expect(role()).toBe("Ben RoyAdmin"));

        // With two admins, nobody has to take over.
        await press("Leave group", details);
        expect(screen.getByRole("alertdialog").textContent).not.toMatch(/become the admin/);
        await press("Cancel");

        await choose("Remove as admin", "Remove Ben Roy as admin?", "Remove");
        await screen.findByText("Ben Roy is no longer an admin");
        await waitFor(() => expect(role()).toBe("Ben Roy"));
        expect(requests).toEqual([
            ["make-admin", "u-ben"],
            ["remove-admin", "u-ben"],
        ]);
    });

    it("say why when a change is refused, and close the question", async () => {
        server.use(
            http.patch(`${API}/chat/room-g/make-admin`, () =>
                HttpResponse.json({ message: "Someone else changed this at the same time." }, { status: 409 })
            )
        );
        const details = await openPanel();
        await press("Options for Cara Lee", details);
        await press("Make admin");
        await press("Make admin", within(screen.getByRole("alertdialog")));
        await screen.findByText("Someone else changed this at the same time.");
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("close the options when someone takes your own role", async () => {
        const details = await openPanel();
        await press("Options for Ben Roy", details);
        group.admins = ["u-cara"];
        fakeSocket.receive("chat_list_changed", { roomId: "room-g" });
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Options for Ben Roy" })).toBeNull());
        expect(details.queryByRole("button", { name: /^Options/ })).toBeNull();
        expect(details.getByRole("button", { name: "Leave group" })).toBeTruthy();
    });

    it("say who becomes admin when the only one leaves, and go back to the list", async () => {
        const details = await openPanel();
        await press("Leave group", details);
        const dialog = screen.getByRole("alertdialog", { name: "Leave Team?" });
        // Cara joined first.
        expect(dialog.textContent).toMatch(/You are the only admin, so Cara Lee will become the admin/);
        await press("Leave", within(dialog));

        await screen.findByText("Select a Chat");
        await screen.findByText("You left Team");
        await waitFor(() => expect(screen.queryByText("Team")).toBeNull());
        expect(requests).toEqual(["leave"]);
        expect(screen.queryByRole("region", { name: "Group details" })).toBeNull();
    });

    it("follow changes that other people make", async () => {
        await openPanel();
        group.name = "Renamed by Ben";
        fakeSocket.receive("chat_list_changed", { roomId: "room-g" });
        await screen.findByRole("heading", { name: "Renamed by Ben" });
    });

    it("close with the chat when someone takes you out of the group", async () => {
        await openPanel();
        isListed = false;
        fakeSocket.receive("chat_list_changed", { roomId: "room-g" });
        await screen.findByText("Select a Chat");
        expect(screen.queryByRole("region", { name: "Group details" })).toBeNull();
    });

    it("open from a link, and lead back to the chat", async () => {
        render("/chat/room-g?details=add");
        const details = within(await panel());
        await press("Back to group details", details);
        await press("Back to the chat", details);
        expect(screen.queryByRole("region", { name: "Group details" })).toBeNull();
        expect(await headerButton()).toBeTruthy();
    });

    it("don't open for a private chat", async () => {
        render("/chat/room-d?details=members");
        await screen.findByRole("heading", { name: "Dan Fox" });
        expect(screen.queryByRole("region", { name: "Group details" })).toBeNull();
    });
});
