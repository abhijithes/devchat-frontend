import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoogleOAuthProvider } from "@react-oauth/google";
// import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import App from "./App.tsx";
import ErrorBoundary from "./components/error-boundary/ErrorBoundary.tsx";
import "./index.css";
import { applyTheme, watchTheme } from "./utils/theme";

applyTheme();
watchTheme();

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
    {/* Optional devtools */}
    {/* <ReactQueryDevtools initialIsOpen={false} /> */}
  </QueryClientProvider>
);
