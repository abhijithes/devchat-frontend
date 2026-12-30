import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import "./theme.css";
import "./App.css";
import CallOverlay from "./components/call/CallOverlay";
import SnackBarContextProvider from "./components/snack-bar/snack-bar-context";
import { CallProvider } from "./contexts/CallContext";
import { UsersInChatProvider } from "./contexts/chatListContext";
import { LoaderProvider } from "./contexts/GlobalLoaderContext";
import PersonalTasksContextProvider from "./contexts/PersonalTasksContext";
import { SocketBaseProvider } from "./contexts/SocketBaseContext";
import AppLayout from "./layouts/AppLayout";
import GlobalLoader from "./layouts/GlobalLoader";
import { useNotificationClicks } from "./utils/useNotificationClicks";

// Each of these is a file of its own, loaded when it is opened for the first time.
const TaskLayout = lazy(() => import("./layouts/TaskLayout"));
const ChatLayout = lazy(() => import("./layouts/ChatLayout"));
const Start = lazy(() => import("./pages/Start"));
const Login = lazy(() => import("./pages/Login"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const NoProjectSelected = lazy(() => import("./pages/NoProjects"));
const Viewproject = lazy(() => import("./pages/viewProject/viewproject"));
const ViewTickets = lazy(() => import("./pages/ViewTaskTable/ViewTaskTable"));
const UserProfile = lazy(() => import("./pages/userprofile/profile"));
const Viewprofile = lazy(() => import("./pages/viewprofile/viewprofile"));
const UserSettingsPage = lazy(() => import("./pages/user-settings/UserSettingsPage"));
const PersonalTasks = lazy(() => import("./components/personal-tasks/PersonalTasks"));
const SelectChat = lazy(() => import("./pages/SelectChat"));
const ChatWindow = lazy(() => import("./pages/chats-window/ChatWindow"));
const NotFound = lazy(() => import("./pages/NotFound"));

const App: React.FC = () => {
  useNotificationClicks();

  return (
    <LoaderProvider>
      <SnackBarContextProvider>
        <UsersInChatProvider>
          <SocketBaseProvider>
            <CallProvider>
              <CallOverlay />
              <PersonalTasksContextProvider>
                <Suspense fallback={<GlobalLoader />}>
                  <Routes>
                    <Route path="/" element={<Start />} />
                    <Route element={<AppLayout />}>
                      <Route path="/login" element={<Login />} />
                      <Route path="/forgot-password" element={<ForgotPassword />} />
                      {/* Task Layout :- All routes under Task Manager */}
                      <Route element={<TaskLayout />}>
                        <Route
                          path="/select-project"
                          element={<NoProjectSelected />}
                        />
                        <Route path="/project/:id" element={<Viewproject />} />
                        <Route path="/profile" element={<UserProfile />} />
                        <Route
                          path="/viewprofile/:id"
                          element={<Viewprofile />}
                        ></Route>
                        <Route
                          path="/project/:projectId/viewtickets"
                          element={<ViewTickets />}
                        />
                        <Route
                          path="/settings"
                          element={<UserSettingsPage />}
                        />
                        {/* The daily reminder links here. In the app, the same list opens as a panel. */}
                        <Route
                          path="/personal-tasks"
                          element={<PersonalTasks />}
                        />
                      </Route>
                      {/* Chat Layout :- All routes under Chat Section */}
                      <Route element={<ChatLayout />}>
                        <Route path="/chat" element={<SelectChat />} />
                        <Route path="/chat/:id" element={<ChatWindow />} />
                      </Route>
                    </Route>
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </PersonalTasksContextProvider>
            </CallProvider>
          </SocketBaseProvider>
        </UsersInChatProvider>
      </SnackBarContextProvider>
    </LoaderProvider>
  );
};

export default App;
