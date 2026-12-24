import axios, { AxiosError } from "axios";

/** Every request to the server goes through this one. */
const api = axios.create({
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** The server sends `redirectTo` when the session is over. The start and the login page need none. */
function redirectToLogin(redirectTo: string) {
  const { pathname, origin } = window.location;
  if (pathname === "/" || pathname.includes("/login")) return;
  window.location.replace(new URL(redirectTo, origin).toString());
}

api.interceptors.response.use(undefined, (error: AxiosError<{ redirectTo?: string } | undefined>) => {
  const redirectTo = error.response?.data?.redirectTo;
  if (redirectTo) redirectToLogin(redirectTo);
  return Promise.reject(error);
});

export default api;
