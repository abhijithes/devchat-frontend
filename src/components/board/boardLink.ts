/** Opens the board on top of its chat, for sending it to the people there. */
export const boardLink = (roomId: string, boardId: string) => `${window.location.origin}/chat/${roomId}?board=${boardId}`;

/** The path inside the app, when an address in a message leads to a whiteboard here. */
export const boardPath = (address: string) => {
    const { origin } = window.location;
    const path = address.startsWith(`${origin}/`) ? address.slice(origin.length) : "";
    return /^\/chat\/[a-f\d]{24}\?board=[a-f\d]{24}$/i.test(path) ? path : null;
};
