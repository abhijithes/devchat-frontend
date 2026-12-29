/** A link to a pull request or an issue on GitHub. */
export interface GithubLink {
    /** The whole address, as it was written. */
    url: string;
    owner: string;
    repo: string;
    kind: "pull" | "issues";
    number: string;
}

// With what can follow the number, such as /files or #issuecomment-1, but not the full stop of a sentence
const LINK = /https?:\/\/(?:www\.)?github\.com\/([a-z\d][a-z\d-]*)\/([\w.-]+)\/(pull|issues)\/([1-9]\d{0,8})(?![\w-])(?:[/?#](?:[^\s]*[^\s.,;:!?)\]}'"])?)?/i;

export const findGithubLink = (text: string): GithubLink | null => {
    const match = LINK.exec(text);
    if (!match) return null;
    const [url, owner, repo, kind, number] = match;
    return { url, owner, repo, kind: kind.toLowerCase() === "pull" ? "pull" : "issues", number };
};

/** "shop-app#214" */
export const shortName = ({ repo, number }: GithubLink) => `${repo}#${number}`;

/** For one line of a message: long addresses would take all of it. */
export const withShortLinks = (text: string) => {
    let rest = text;
    let short = "";
    for (let link = findGithubLink(rest); link; link = findGithubLink(rest)) {
        const start = rest.indexOf(link.url);
        short += rest.slice(0, start) + shortName(link);
        rest = rest.slice(start + link.url.length);
    }
    return short + rest;
};

/** The text beside a card. The link goes when it stands at one end, and stays, as a short name, inside a sentence. */
export const withoutLink = (text: string, { url }: GithubLink) => {
    const start = text.indexOf(url);
    const before = text.slice(0, start);
    const after = text.slice(start + url.length);
    if (!after.trim()) return before.trimEnd();
    if (!before.trim() && /^\s/.test(after)) return after.trimStart();
    return text;
};
