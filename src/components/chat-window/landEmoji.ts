import { prefersLessMotion } from "../../utils/motion";

/** An emoji that was just picked, and where it was at that moment. */
export interface PickedEmoji {
    emoji: string;
    from: DOMRect;
}

const FLIGHT_MS = 360;
const centerOf = ({ left, top, width, height }: DOMRect) => ({ x: left + width / 2, y: top + height / 2 });

/** Lets a picked emoji move to its place under the message, which then opens up. */
export const landEmoji = ({ emoji, from }: PickedEmoji, chip: HTMLElement) => {
    // Some browsers in tests have no animations.
    if (prefersLessMotion() || typeof chip.animate !== "function") return;

    const start = centerOf(from);
    const end = centerOf((chip.firstElementChild ?? chip).getBoundingClientRect());
    const flying = document.createElement("span");
    flying.textContent = emoji;
    flying.setAttribute("aria-hidden", "true");
    flying.style.cssText = `position:fixed;left:${start.x}px;top:${start.y}px;z-index:1100;font-size:26px;line-height:1;pointer-events:none`;
    document.body.append(flying);

    const at = (x: number, y: number, scale: number) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
    const flight = flying.animate(
        [{ transform: at(0, 0, 1.2) }, { transform: at(end.x - start.x, end.y - start.y, 0.62) }],
        { duration: FLIGHT_MS, easing: "cubic-bezier(0.35, 0.1, 0.2, 1)" },
    );
    flight.onfinish = flight.oncancel = () => flying.remove();
    chip.animate([{ transform: "scale(0)" }, { transform: "scale(1.14)", offset: 0.6 }, { transform: "none" }], {
        duration: 300,
        delay: FLIGHT_MS - 70,
        fill: "backwards",
        easing: "ease-out",
    });
};
