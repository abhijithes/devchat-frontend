import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Suspense, useEffect } from "react";
import { getToken } from "../utils/token";
import { useLoader } from "../contexts/GlobalLoaderContext";
import GlobalLoader from "./GlobalLoader";
import { useSnackBar } from "../components/snack-bar/snack-bar-context";
import NavBar from "../components/NavBar";
import ErrorBoundary from "../components/error-boundary/ErrorBoundary";
import { usePushSetup } from "../utils/usePushSetup";
import PersonalTasksSideBar from "../components/personal-tasks/PersonalTasksSideBar";

// The pages for people who aren't logged in
const OPEN_PAGES = ["/login", "/forgot-password"];

const AppLayout = () => {
  const { isLoading } = useLoader();
  const { showSnackBar } = useSnackBar();
  const { pathname } = useLocation();

  // Auto-register service worker and subscribe to push notifications
  usePushSetup();

  const isLogged = !!getToken();
  useEffect(() => {
    if (!isLogged) showSnackBar("Login to access all features", "error", 3000);
  }, [isLogged, showSnackBar]);

  if (!isLogged && !OPEN_PAGES.includes(pathname)) return <Navigate to="/login" replace />;

  return (
    <>
      {isLogged && <NavBar />}
      {isLoading && <GlobalLoader />}
      <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<GlobalLoader />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
      {isLogged && <PersonalTasksSideBar />}
    </>
  );
};

export default AppLayout;
