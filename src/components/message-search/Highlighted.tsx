/** A text with the words that were searched for marked in it. */
const Highlighted = ({ text, words }: { text: string; words: string }) => {
    const pattern = new RegExp(`(${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    // Split with a group in the pattern: every second part is a match.
    return text.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
            <mark key={index} className="rounded px-0.5 bg-violet-200 text-black">
                {part}
            </mark>
        ) : (
            part
        ),
    );
};

export default Highlighted;
