import { colorNumber } from "../../utils/personColor";

// The middle of the colors in Avatar.tsx, in the same order, so that a pointer matches the picture in the bar
// above the board: red, blue, green, yellow, purple, pink, indigo and teal.
const COLORS = ["#e7000b", "#155dfc", "#008236", "#a65f00", "#9810fa", "#e60076", "#4f39f6", "#00786f"];

export const pointerColor = (name: string) => COLORS[colorNumber(name, COLORS.length)];
