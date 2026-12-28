export interface Notification {
    _id: string;
    message: string;
    read: boolean;
    senderId: {
        _id: string;
        email: string;
        profilePicture?: string;
    };
    navigationPath: string;
    timeStamp: string;
}
