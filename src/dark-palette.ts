import colors from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";

// The dark theme turns every color scale around: white becomes near-black, 50 becomes
// 950, 100 becomes 900 and so on. Classes such as "bg-white text-zinc-700" therefore
// work in both themes, and nothing needs a "dark:" class.

const SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
const NEUTRALS = ["slate", "gray", "zinc", "neutral", "stone"];
const HUES = [
    "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan",
    "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
] as const;

const WHITE = "#121214";
const BLACK = "#ffffff";
// A little lighter than Tailwind's darkest grays, so that cards, hovers and lines stay apart.
const GRAYS = [
    "#1a1a1d", "#232327", "#323238", "#46464e", "#7c7c87", "#9c9ca6", "#bcbcc4", "#d4d4da", "#e6e6ea", "#f4f4f6", "#fafafa",
];

const palette: Record<string, string> = {
    "color-scheme": "dark",
    "--color-white": WHITE,
    "--color-black": BLACK,
    // The app's own names, from theme.css
    "--color-primary": "#1c1c20",
    "--color-secondary": "#e4f4f4",
    "--color-background": WHITE,
    "--color-text": BLACK,
    "--color-accent": BLACK,
    "--color-button": BLACK,
    "--color-raised": GRAYS[3],
};
SHADES.forEach((shade, index) => {
    for (const name of NEUTRALS) palette[`--color-${name}-${shade}`] = GRAYS[index];
    for (const name of HUES) palette[`--color-${name}-${shade}`] = colors[name][SHADES[SHADES.length - 1 - index]];
});

export default plugin(({ addBase }) => addBase({ ':root[data-theme="dark"]': palette }));
