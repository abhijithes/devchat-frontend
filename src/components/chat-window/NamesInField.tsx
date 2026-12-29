import { useLayoutEffect, useRef, type RefObject } from "react";
import type { TextPart } from "../../utils/mentions";

interface NamesInFieldProps {
    parts: TextPart[];
    fieldRef: RefObject<HTMLTextAreaElement | null>;
}

/**
 * A field can't color some of its words. So while a name is in it, its own text is
 * see-through, and the same text stands behind it here. It has to break its lines
 * in the same places: give both the same font, width and spacing.
 */
const NamesInField = ({ parts, fieldRef }: NamesInFieldProps) => {
    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const field = fieldRef.current;
        if (!field) return;
        const follow = () => {
            if (ref.current) ref.current.scrollTop = field.scrollTop;
        };
        follow();
        field.addEventListener("scroll", follow);
        return () => field.removeEventListener("scroll", follow);
    }, [fieldRef, parts]);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden pointer-events-none whitespace-pre-wrap break-words text-black"
        >
            {parts.map(({ text, isName }, index) => (
                <span key={index} className={isName ? "text-violet-700" : undefined}>
                    {text}
                </span>
            ))}
            {/* Without it, a new line at the end would have no height. */}
            {"\u200b"}
        </div>
    );
};

export default NamesInField;
