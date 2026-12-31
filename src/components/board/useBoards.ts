import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSocket } from "../../contexts/SocketBaseContext";
import { getBoards } from "../../services/board-service";
import type { Board, PersonOnBoard } from "../../types/board";

export const boardsKey = (roomId: string | undefined) => ["boards", roomId];

/** The whiteboards of a chat, and who is on them. */
export const useBoards = (roomId: string | undefined) =>
    useQuery({
        queryKey: boardsKey(roomId),
        queryFn: () => getBoards(roomId!),
        enabled: !!roomId,
    });

/** Keeps the list of the open chat up to date. Used once, by the chat itself. */
export const useBoardNews = (roomId: string | undefined) => {
    const { socket } = useSocket();
    const queryClient = useQueryClient();

    useEffect(() => {
        if (!roomId) return;
        const reload = () => queryClient.invalidateQueries({ queryKey: boardsKey(roomId) });

        const onPeople = (data: { boardId: string; roomId: string; people: PersonOnBoard[] }) => {
            const people = [...new Set(data.people.map(({ id }) => id))];
            queryClient.setQueryData<Board[]>(boardsKey(data.roomId), (boards) =>
                boards?.map((board) => (board._id === data.boardId ? { ...board, people } : board)),
            );
        };

        // Nothing arrives while the connection is lost.
        socket.on("connect", reload);
        socket.on("boards_changed", reload);
        socket.on("board:people", onPeople);
        return () => {
            socket.off("connect", reload);
            socket.off("boards_changed", reload);
            socket.off("board:people", onPeople);
        };
    }, [socket, roomId, queryClient]);
};
