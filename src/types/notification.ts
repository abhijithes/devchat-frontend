export interface Notification {
    _id: string;
    message: string;
    /** "mention" when a chat message names you. */
    type?: string;
    /** The words of that message */
    detail?: string;
    read: boolean;
    senderId: {
        _id: string;
        email: string;
        profilePicture?: string;
    };
    navigationPath: string;
    timeStamp: string;
}
