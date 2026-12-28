import {
  Chat,
  KeyboardArrowLeft,
  KeyboardArrowRight,
  Logout,
  Notifications,
  NotificationsActive,
  Settings,
  TaskAltSharp,
} from "@mui/icons-material";
import { LayoutList, MenuIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { SignedInUser } from "../types/user";
import { getToken, getUserPublicInfo } from "../utils/token";
import { logout } from "../utils/logout";
import { useSnackBar } from "./snack-bar/snack-bar-context";
import NotificationBox from "./notification-box/NotificationBox";
import { useSocket } from "../contexts/SocketBaseContext";
import { app_icon_path } from "../constant/app_icons";
import { usePersonalTasks } from "../contexts/PersonalTasksContext";

/** Your picture, or the first letter of your name. */
const MyPicture = ({ user, title, className }: { user: SignedInUser | null; title: string; className: string }) => (
  <div
    title={title}
    className={`w-10 h-10 rounded-full border border-zinc-300 bg-white grid place-items-center ${className}`}
  >
    {user?.profilePicture ? (
      <img
        src={user.profilePicture}
        alt={user.firstName}
        className="w-full h-full object-cover rounded-full aspect-square"
      />
    ) : (
      user?.firstName?.charAt(0).toUpperCase() || "L"
    )}
  </div>
);

const NavBar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!getToken());
  const [user] = useState(getUserPublicInfo);

  const notificationBoxRef = useRef<HTMLDivElement>(null);
  const [openNotification, setOpenNotification] = useState(false);
  const { notifications } = useSocket();

  const navigation = useNavigate();
  const { showSnackBar } = useSnackBar();
  const { setWindow } = usePersonalTasks();

  const toggleMenu = () => setIsOpen((p) => !p);
  const closeMenu = () => setIsOpen(false);

  useEffect(() => {
    if (sessionStorage.getItem("DEV_CHATX_OPENED_NOS")) return;
    sessionStorage.setItem("DEV_CHATX_OPENED_NOS", "true");
    showSnackBar("Welcome to DevChats.io", "success", 3000);
  }, [showSnackBar]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notificationBoxRef.current &&
        !notificationBoxRef.current.contains(event.target as Node)
      ) {
        setOpenNotification(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    if (!confirm("Are you sure you want to logout?")) return;
    setIsLoggedIn(false);
    closeMenu();
    logout();
  };

  return (
    <nav className="backdrop-blur-xs bg-linear-to-tl from-black/5 to-white/10 border-zinc-200 rounded fixed top-0 left-0 right-0 md:top-5 md:left-auto md:right-8 md:w-max z-[45]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex gap-5 justify-between items-center h-14">
          {/* Logo */}
          <Link to={"/"} className="text-xl font-bold text-zinc-900">
            <div className="flex items-center gap-2">
              <img src={app_icon_path} className="size-5" /> Dev chats io
            </div>
          </Link>

          {/* navigation arrows */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label="Back"
              onClick={() => navigation(-1)}
              className="flex text-gray-600 cursor-pointer"
            >
              <KeyboardArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Forward"
              onClick={() => navigation(1)}
              className="flex text-gray-600 cursor-pointer"
            >
              <KeyboardArrowRight className="h-6 w-6" />
            </button>
          </div>

          {/* Desktop Menu */}
          <ul className="hidden md:flex space-x-6 items-center">
            <li>
             <div className="size-9 p-2 centered rounded-full bg-violet-100">
               <Link
                to="/chat"
                title="Go to developer chats"
                className="text-gray-600 hover:text-zinc-900"
              >
                <Chat  fontSize="small" className="text-violet-600" />
              </Link>
             </div>
            </li>

            <li>
              <button
                type="button"
                title="Personal Tasks Manager"
                onClick={() => setWindow(true)}
                className="block cursor-pointer"
              >
                <LayoutList size={18} />
              </button>
            </li>

            <li>
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={openNotification}
                onClick={() => setOpenNotification((pre) => !pre)}
                className="text-gray-600 hover:text-zinc-900"
              >
                {notifications.some((item) => !item.read) ? (
                  <NotificationsActive
                    htmlColor="green"
                    className="notification-active"
                  />
                ) : (
                  <Notifications />
                )}
              </button>
              <NotificationBox
                ref={notificationBoxRef}
                opened={openNotification}
                closeNotificationBox={() => setOpenNotification(false)}
                style="text-gray-600 hover:text-zinc-900"
              />
            </li>

            <li>
              <Link
                to="/settings"
                className="text-gray-600 hover:text-zinc-900"
              >
                <Settings />
              </Link>
            </li>

            {isLoggedIn ? (
              <li className="relative group">
                <Link
                  to="/profile"
                  className="text-gray-600 hover:text-zinc-900"
                >
                  <MyPicture user={user} title="profile page" className="text-black hover:bg-gray-100" />
                </Link>
                <div className="hidden group-hover:block absolute right-0 w-48 bg-white border border-gray-200 rounded shadow-lg z-40">
                  <ul>
                    <li>
                      <Link
                        to="/profile"
                        className="block px-4 py-2 text-gray-800 hover:bg-gray-200"
                      >
                        Account
                      </Link>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="block w-full text-left px-4 py-2 text-red-500 hover:bg-gray-100 cursor-pointer"
                      >
                        Logout
                      </button>
                    </li>
                  </ul>
                </div>
              </li>
            ) : (
              <div className="flex gap-4">
                <li>
                  <Link to={"/login"}> Login </Link>
                </li>
              </div>
            )}
          </ul>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              onClick={toggleMenu}
              className="text-gray-700 focus:outline-none"
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
            >
              {isOpen ? (
                <XIcon className="h-6 w-6" />
              ) : (
                <MenuIcon className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <ul className="md:hidden bg-white px-2 pt-2 pb-3 space-y-2 shadow">
          <li>
            <Link
              to="/chat"
              title="Go to developer chats"
              className="block px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
              onClick={closeMenu}
            >
              <Chat fontSize="small" /> Dev Chats
            </Link>
          </li>

          <li>
            <button
              type="button"
              title="Personal Tasks Manager"
              onClick={() => setWindow(true)}
              className="block w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
            >
              <TaskAltSharp fontSize={"small"} /> Quick Personal Tasks
            </button>
          </li>

          <li className="relative">
            <button
              onClick={() => setOpenNotification((p) => !p)}
              className="flex items-center gap-2 w-full px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
            >
              {notifications.some((item) => !item.read) ? (
                <NotificationsActive htmlColor="green" />
              ) : (
                <Notifications />
              )}
              Notifications
            </button>
            {openNotification && (
              <div ref={notificationBoxRef}>
                <NotificationBox
                  opened={openNotification}
                  closeNotificationBox={() => setOpenNotification(false)}
                  style="bg-white border"
                />
              </div>
            )}
          </li>

          <li>
            <Link
              to="/settings"
              className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
              onClick={closeMenu}
            >
              <Settings /> Settings
            </Link>
          </li>

          {isLoggedIn ? (
            <>
              <li>
                <Link
                  to="/profile"
                  className="flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
                  onClick={closeMenu}
                >
                  <MyPicture user={user} title="profile" className="" />
                  {user?.firstName || "My Account"}
                </Link>
              </li>

              <li>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-red-500 hover:bg-gray-100 rounded cursor-pointer"
                >
                  <Logout /> Logout
                </button>
              </li>
            </>
          ) : (
            <li>
              <Link
                to="/login"
                className="block px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
                onClick={closeMenu}
              >
                Login
              </Link>
            </li>
          )}
        </ul>
      )}
    </nav>
  );
};

export default NavBar;
