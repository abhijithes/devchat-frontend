import { endpoints } from "../constant/constant";
import type { Notification } from "../types/notification";
import api from "../utils/axios";

export const getNotifications = async (): Promise<Notification[]> => {
    const { data } = await api.get<{ notifications?: Notification[] }>(`${endpoints.getNotifications}/`);
    return data.notifications ?? [];
};

export const markNotificationRead = async (id: string): Promise<void> => {
    await api.patch(endpoints.updateNotification(id), {});
};

export const deleteNotification = async (id: string): Promise<void> => {
    await api.delete(endpoints.deleteNotification(id));
};

export const deleteNotifications = async (notificationIds: string[]): Promise<void> => {
    await api.delete(endpoints.deleteNotificationBulk, { data: { notificationIds } });
};
