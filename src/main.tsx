import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoogleOAuthProvider } from "@react-oauth/google";

import App from "./App.tsx";
import ErrorBoundary from "./components/error-boundary/ErrorBoundary.tsx";
import "./index.css";
import { applyTheme, watchTheme } from "./utils/theme";

applyTheme();
watchTheme();

// A new version of the app replaces the files of the pages. Someone who still has the old
// one open then can't load a page they haven't opened yet, so the app is loaded again, once.
window.addEventListener("vite:preloadError", () => {
  const lastTime = Number(sessionStorage.getItem("DEV_CHATX_RELOADED_AT"));
  if (Date.now() - lastTime < 60_000) return;
  sessionStorage.setItem("DEV_CHATX_RELOADED_AT", String(Date.now()));
  window.location.reload();
});

// Create a QueryClient instance
const queryClient = new QueryClient();
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <GoogleOAuthProvider clientId={googleClientId}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </BrowserRouter>
    </GoogleOAuthProvider>
  </QueryClientProvider>
);
