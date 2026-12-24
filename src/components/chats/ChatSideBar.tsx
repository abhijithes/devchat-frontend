import { ChatOutlined, GroupAddOutlined } from "@mui/icons-material";
import { useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import { useState } from "react";
import DialogueBox from "../dailogue-box/dialogueBox";
import ListMembers from "./ListMembers";
import { openChats } from "../../services/chat-service";
import { useLoader } from "../../contexts/GlobalLoaderContext";
import { useNavigate } from "react-router-dom";
import { useSnackBar } from "../snack-bar/snack-bar-context";
import type { BaseUserInfo } from "../../constant/types";
import { ChatSettingsContent } from "./ChatSettings";

const ChatSideBar = () => {
  const { showLoader, hideLoader } = useLoader();
  const { showSnackBar } = useSnackBar();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [openSearchUserDialog, setOpenSearchUserDialog] = useState(false);
  const [openGroupCreate, setOpenGroupCreate] = useState(false);
  const [groupName, setGroupName] = useState("");

  const openNewChat = (isGroup: boolean) => {
    setOpenGroupCreate(isGroup);
    setGroupName("");
    setOpenSearchUserDialog(true);
  };

  const handleMakeChat = async (selectedUsers: BaseUserInfo[]) => {
    if (selectedUsers.length === 0) {
      setOpenSearchUserDialog(false);
      return;
    }
    showLoader();
    try {
      const response = await openChats(
        selectedUsers.map((u) => u._id),
        openGroupCreate ? groupName : undefined,
      );
      // The chat can only be opened once it is in the list.
      await queryClient.invalidateQueries({ queryKey: ["chatList"] });
      setOpenSearchUserDialog(false);
      navigate(`/chat/${response.data.chatId}`);
    } catch {
      showSnackBar("The chat couldn't be opened. Please try again.", "error", 3000);
    } finally {
      hideLoader();
    }
  };

  const [openSettingsDialog, setOpenSettingsDialog] = useState(false);

  const actions = [
    { name: "New chat", action: () => openNewChat(false), icon: <ChatOutlined /> },
    { name: "New group chat", action: () => openNewChat(true), icon: <GroupAddOutlined /> },
    // Only about the list on desktop
    { name: "Chat settings", action: () => setOpenSettingsDialog(true), icon: <Settings />, style: "hidden md:block" },
  ];

  return (
    <aside className="w-full md:w-64 md:h-full p-2 md:p-4">
      {/* Dialog boxes for aside function  : start */}
      <DialogueBox
        heading={openGroupCreate ? "Create  group" : "Search user"}
        opened={openSearchUserDialog}
        onClose={() => setOpenSearchUserDialog(false)}
        className={``}
      >
        {openGroupCreate && (
          <div className="flex flex-col gap-2 mb-5">
            <label className="input-label" htmlFor="group-name">
              Group Name
            </label>
            <input
              type="text"
              id="group-name"
              className="input-field"
              placeholder="Give group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
        )}
        {openGroupCreate && (
          <label className="input-label ">Select chats</label>
        )}
        <ListMembers
          // Starts without anyone selected when the kind of chat changes
          key={openGroupCreate ? "group" : "private"}
          onSubmit={handleMakeChat}
          selectType={openGroupCreate ? "multiple" : "single"}
        />
      </DialogueBox>
      <DialogueBox
        heading="Chat Settings"
        opened={openSettingsDialog}
        onClose={() => setOpenSettingsDialog(false)}
      >
        <ChatSettingsContent />
      </DialogueBox>
      {/* Left sidebar content */}
      <h1 className="heading mt-5 hidden md:block">DevChats.io</h1>

      <ul className="flex md:flex-col gap-1 md:mt-5">
        {actions.map((item) => (
          <li key={item.name} className={`flex-1 md:flex-none ${item.style ?? ""}`}>
            <button
              type="button"
              onClick={item.action}
              className="w-full hover:bg-violet-200 p-1 text-sm md:text-base rounded-xl flex gap-2 items-center justify-center md:justify-start group cursor-pointer"
            >
              <div className="size-8 text-violet-700 bg-linear-to-r- from-zinc-100 to-zinc-200 p-1 rounded-lg group-hover:from-violet-100 group-hover:to-violet-300 transition-all">
                {item.icon}
              </div>
              <p className="group-hover:translate-x-1 group-hover:text-violet-700 transition-all">
                {item.name}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
};

export default ChatSideBar;
