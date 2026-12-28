export type Theme = "light" | "dark" | "system";

const KEY = "DEV_CHATX_THEME";
const systemIsDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** The chosen theme. Light until someone chooses, because the app was always light. */
export const getTheme = (): Theme => {
    const saved = localStorage.getItem(KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
};

export const isDark = () => getTheme() === "dark" || (getTheme() === "system" && systemIsDark());

/** Shows the chosen theme. The colors are in dark-palette.ts. index.html does the same before the app loads. */
export const applyTheme = () => {
    document.documentElement.dataset.theme = isDark() ? "dark" : "light";
};

export const setTheme = (theme: Theme) => {
    localStorage.setItem(KEY, theme);
    applyTheme();
};

/** Follows a change in the computer's own setting, and one made in another tab. */
export const watchTheme = () => {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
    window.addEventListener("storage", (event) => {
        if (event.key === KEY) applyTheme();
    });
};
