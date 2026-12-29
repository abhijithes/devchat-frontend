// Someone reading older messages isn't pulled down when a new one arrives.
export const NEAR_BOTTOM_PX = 200;
// The field covers the end of the list.
const FIELD_PX = 110;

export const distanceToBottom = (list: HTMLElement) => list.scrollHeight - list.scrollTop - list.clientHeight;

/** Whether some of a message can be seen in the list. */
export const isInView = (messageId: string, list: HTMLElement) => {
    const message = document.getElementById(`message-${messageId}`)?.getBoundingClientRect();
    if (!message) return false;
    const { top, bottom } = list.getBoundingClientRect();
    return message.bottom > top && message.top < bottom - FIELD_PX;
};
