const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3600],
    ["minute", 60],
];

const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "2 hours ago", "yesterday", "last week" */
export const shortAgo = (date: string, now = Date.now()) => {
    const seconds = Math.max(0, (now - new Date(date).getTime()) / 1000);
    const found = UNITS.find(([, size]) => seconds >= size);
    if (!found) return "just now";
    const [unit, size] = found;
    return format.format(-Math.floor(seconds / size), unit);
};
