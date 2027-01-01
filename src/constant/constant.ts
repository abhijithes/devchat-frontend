export const api_url = import.meta.env.VITE_API_URL || "https://devchat-backend-kpfa.onrender.com/api";

export const socket_url = import.meta.env.VITE_SOCKET_URL || "https://devchat-backend-kpfa.onrender.com";

const current_url = api_url;

export const endpoints = {
    register: `${current_url}/users/register`,
    login: `${current_url}/users/login`,
    googleLogin: `${current_url}/users/auth/google`,
    searchUser: `${current_url}/users/searchUser`,

    // otp service api
    optSend: `${current_url}/users/otp`,
    otpVerify: `${current_url}/users/verifyotp`,

    forgotPassword: `${current_url}/users/password/forgot`,
    resetPassword: `${current_url}/users/password/reset`,
    changePassword: (id: string) => `${current_url}/users/${id}/password`,

    getUserById: (id: string) => `${current_url}/users/${id}`,
    getUserWithProjects: (id: string) => `${current_url}/users/${id}?include=projects`,
    fetchPublicProfile: (id: string) => `${current_url}/users/publicprofile/${id}?include=projects`,
    updateUser: (id: string) => `${current_url}/users/update/${id}`,
    getRemovalPlan: (id: string) => `${current_url}/users/${id}/removal`,
    removeAccount: (id: string) => `${current_url}/users/${id}`,
    updatePinnedProj: (id: string) => `${current_url}/users/${id}/updatePinnedProject`,

    addmember: (id: string) => `${current_url}/projects/addmember/${id}`,
    removeMember: (id: string) => `${current_url}/projects/removeMember/${id}`,
    removeManager: (id: string) => `${current_url}/projects/removeManager/${id}`,
    addmanager: (id: string) => `${current_url}/projects/addmanager/${id}`,

    upload: `${current_url}/upload`,
    addDoc: (id: string) => `${current_url}/projects/uploudDocument/${id}`,
    deleteDoc: (projectid: string, docId: string) => `${current_url}/projects/${projectid}/deleteDoc/${docId}`,

    createProject: `${current_url}/projects/createProject`,
    getAllProjectNames: `${current_url}/projects/projectNames`,
    getProjectById: (id: string) => `${current_url}/projects/${id}`,
    updateProject: (id: string) => `${current_url}/projects/updateProject/${id}`,
    updateProjectStatus: (id: string) => `${current_url}/projects/updateStatus/${id}`,
    deleteProject: (id: string) => `${current_url}/projects/${id}`,

    // New Task routes
    createTask: (projectId: string) => `${current_url}/tickets/projects/${projectId}/tasks`,
    newTaskForm: (projectId: string) => `${current_url}/tickets/projects/${projectId}/tasks/new`,
    getTasks: (projectId: string, page: number, limit: number, query: string, sortfield: string) =>
        `${current_url}/tickets/projects/${projectId}/tasks/search?page=${page}&limit=${limit}&searchQuery=${encodeURIComponent(query)}&sortField=${sortfield}`,
    updateTask: (projectId: string, taskId: string) => `${current_url}/tickets/projects/${projectId}/tasks/${taskId}`,
    deleteTask: (projectId: string, taskId: string) => `${current_url}/tickets/projects/${projectId}/tasks/${taskId}`,
    getTaskPreview: (projectId: string) => `${current_url}/tickets/projects/${projectId}/tasks/preview`,
    setTaskProgressStatus: (taskId: string) => `${current_url}/tickets/task/${taskId}/progressPercentage`,

    getTaskData: (id: string) => `${current_url}/tickets/projects/task/${id}`,
    UpdateTaskDescriptions: (id: string) => `${current_url}/tickets/task/${id}/editDescription`,
    AddTaskDocument: (id: string) => `${current_url}/tickets/task/${id}/adddocument`,
    deleteTicketDoc: (ticketId: string, docId: string) => `${current_url}/tickets/task/${ticketId}/deletedocument/${docId}`,

    addComment: (id: string) => `${current_url}/tickets/task/${id}/comments`,
    editComment: (taskId: string, commentId: string) => `${current_url}/tickets/task/${taskId}/comments/${commentId}`,
    deleteComment: (taskId: string, commentId: string) => `${current_url}/tickets/task/${taskId}/comments/${commentId}`,

    //notification
    getNotifications: `${current_url}/notifications`,
    updateNotification: (id: string) => `${current_url}/notifications/${id}`,
    deleteNotification: (id: string) => `${current_url}/notifications/${id}`,
    deleteNotificationBulk: `${current_url}/notifications/bulkdelete`,

    // chat endpoints
    createChat: `${current_url}/chat/create`,
    getChatsList: `${current_url}/chat/chat-list`,
    renameGroup: (roomId: string) => `${current_url}/chat/${roomId}/rename`,
    leaveGroup: (roomId: string) => `${current_url}/chat/${roomId}/leave`,
    addGroupMembers: (roomId: string) => `${current_url}/chat/${roomId}/add-member`,
    makeGroupAdmin: (roomId: string) => `${current_url}/chat/${roomId}/make-admin`,
    removeGroupAdmin: (roomId: string) => `${current_url}/chat/${roomId}/remove-admin`,
    removeGroupMember: (roomId: string) => `${current_url}/chat/${roomId}/remove-member`,
    getChats: (roomId: string, cursor: string | null, limit?: number) =>
        `${current_url}/message/get-messages/${roomId}?cursor=${cursor ?? ""}${limit ? `&limit=${limit}` : ""}`,
    searchMessages: `${current_url}/message/search`,

    //Message endpoints
    sendMessage: `${current_url}/message/create`,
    forwardMessage: `${current_url}/message/forward`,
    updateMessage: (id: string) => `${current_url}/message/update/${id}`,
    deleteMessage: (id: string) => `${current_url}/message/delete/${id}`,
    setReaction: (id: string) => `${current_url}/message/reaction/${id}`,
    markAsRead: `${current_url}/message/markasread`,

    // What a link to GitHub leads to
    githubCard: `${current_url}/github/card`,

    // Whiteboards
    boardsOf: (roomId: string) => `${current_url}/board/room/${roomId}`,
    board: (id: string) => `${current_url}/board/${id}`,

    // call endpoints
    getIceServers: `${current_url}/call/ice-servers`,
    getCallSound: (callId: string) => `${current_url}/call/sound/${callId}`,
    getGroupCalls: `${current_url}/call/groups`,
    joinGroupCall: (roomId: string) => `${current_url}/call/groups/${roomId}/join`,
    createCallLog: `${current_url}/call/call-log`,
    getCallLogsByRoom: (roomId: string, cursor: string | null) =>
        `${current_url}/call/call-log/${roomId}?cursor=${cursor ?? ""}`,

    // Notes of a call
    sendSpeech: (callId: string) => `${current_url}/call/notes/${callId}/sound`,
    callNotes: (id: string) => `${current_url}/call/notes/${id}`,
    spokenLines: (id: string) => `${current_url}/call/notes/${id}/lines`,
    writeNotesAgain: (id: string) => `${current_url}/call/notes/${id}/retry`,
    callSuggestion: (id: string, suggestionId: string) => `${current_url}/call/notes/${id}/suggestions/${suggestionId}`,

    // Browser notifications
    pushKey: `${current_url}/users/push/key`,
    subscribeToPush: `${current_url}/users/push/subscribe`,
    unsubscribeFromPush: `${current_url}/users/push/unsubscribe`,

    // AI endpoint
    aiRun: `${current_url}/ai/run`,

    // Personal Tasks endpoint
    personaTasks: `${current_url}/personal-tasks`
};
