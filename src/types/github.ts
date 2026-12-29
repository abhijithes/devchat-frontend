/** What GitHub says about a pull request or an issue. */
export interface GithubCardData {
    kind: "pull" | "issue";
    state: "open" | "draft" | "merged" | "closed";
    title: string;
    author: string | null;
    /** When it was merged, closed or else opened. */
    at: string | null;
    additions?: number;
    deletions?: number;
    comments?: number;
}

export interface GithubAnswer {
    card: GithubCardData | null;
    /** Why there is none: GitHub doesn't show it to everyone, or couldn't be asked. */
    reason?: "private" | "unavailable";
}
