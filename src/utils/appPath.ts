/** An address inside the app. Older notifications hold some without the first slash. */
export const appPath = (path: string) => (path.startsWith("/") ? path : `/${path}`);
