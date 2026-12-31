import { endpoints } from "../constant/constant";
import type { Board } from "../types/board";
import api from "../utils/axios";

/** The whiteboards of a chat, the one that was drawn on last first. */
export const getBoards = async (roomId: string): Promise<Board[]> => {
    const { data } = await api.get<{ boards: Board[] }>(endpoints.boardsOf(roomId));
    return data.boards;
};

export const createBoard = async (roomId: string): Promise<Board> => {
    const { data } = await api.post<{ board: Board }>(endpoints.boardsOf(roomId), {});
    return data.board;
};

/** The board that was drawn on last. Makes the first one of a chat. */
export const openLatestBoard = async (roomId: string): Promise<Board> => {
    const { data } = await api.post<{ board: Board }>(endpoints.boardsOf(roomId), { orLatest: true });
    return data.board;
};

export const renameBoard = async (id: string, name: string): Promise<void> => {
    await api.patch(endpoints.board(id), { name });
};

export const deleteBoard = async (id: string): Promise<void> => {
    await api.delete(endpoints.board(id));
};
