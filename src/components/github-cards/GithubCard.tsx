import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleDot, GitMerge, GitPullRequest, GitPullRequestClosed, GitPullRequestDraft, Lock, Unplug, type LucideIcon } from "lucide-react";
import { getGithubCard } from "../../services/github-service";
import type { GithubCardData } from "../../types/github";
import { shortAgo } from "../../utils/shortAgo";
import type { GithubLink } from "./githubLink";

interface Look {
    label: string;
    icon: LucideIcon;
    colors: string;
}

const GREEN = "bg-green-100 text-green-700";
const VIOLET = "bg-violet-100 text-violet-700";

const PULL_LOOKS: Record<GithubCardData["state"], Look> = {
    open: { label: "Open", icon: GitPullRequest, colors: GREEN },
    draft: { label: "Draft", icon: GitPullRequestDraft, colors: "bg-zinc-200 text-zinc-700" },
    merged: { label: "Merged", icon: GitMerge, colors: VIOLET },
    closed: { label: "Closed", icon: GitPullRequestClosed, colors: "bg-red-100 text-red-700" },
};
const lookOf = ({ kind, state }: GithubCardData): Look => {
    if (kind === "pull") return PULL_LOOKS[state];
    // A closed issue is good news.
    return state === "closed" ? { label: "Closed", icon: CircleCheck, colors: VIOLET } : { label: "Open", icon: CircleDot, colors: GREEN };
};

// As wide as the message, and as high in each state, so nothing jumps when the answer comes.
const CARD = "block w-0 min-w-full min-h-27 mt-1.5 first:mt-0.5 px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-left";
const KEEP_MS = 10 * 60 * 1000;

/** What a link in a message leads to. The server asks GitHub, and only knows what is public. */
const GithubCard = ({ link }: { link: GithubLink }) => {
    const { owner, repo, kind, number } = link;
    const { data, isPending } = useQuery({
        queryKey: ["githubCard", owner, repo, kind, number],
        queryFn: () => getGithubCard(link),
        staleTime: KEEP_MS,
        gcTime: KEEP_MS,
        retry: false,
    });

    if (isPending) {
        return (
            <div role="status" aria-label="Loading the preview" className={`${CARD} animate-pulse`}>
                <div className="w-1/2 h-3 mt-1 rounded bg-zinc-200" />
                <div className="w-11/12 h-3.5 mt-3 rounded bg-zinc-200" />
                <div className="w-2/5 h-5 mt-4 rounded-full bg-zinc-200" />
            </div>
        );
    }

    const card = data?.card;
    const isHidden = data?.reason === "private";
    const look = card && lookOf(card);
    const Icon = look ? look.icon : isHidden ? Lock : Unplug;

    return (
        <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${CARD} hover:bg-zinc-100 hover:border-zinc-300 transition-colors ${card ? "" : "!flex items-center gap-3"}`}
        >
            {card && look ? (
                <>
                    <span className="block truncate text-[13px] text-zinc-600">
                        {owner}/{repo} #{number}
                    </span>
                    <span className="mt-0.5 mb-2 line-clamp-2 break-words text-[15px] leading-snug font-medium">{card.title}</span>
                    <span className="flex items-center gap-2 text-[13px] text-zinc-600">
                        <span className={`shrink-0 h-6.5 pl-2 pr-2.5 inline-flex items-center gap-1 rounded-full font-medium ${look.colors}`}>
                            <Icon size={15} />
                            {look.label}
                        </span>
                        <span className="flex-1 min-w-0 truncate">
                            {[card.author, card.at && shortAgo(card.at)].filter(Boolean).join(", ")}
                        </span>
                        {card.additions !== undefined ? (
                            <span className="hidden md:inline shrink-0" aria-label={`${card.additions} lines added, ${card.deletions} removed`}>
                                +{card.additions} −{card.deletions}
                            </span>
                        ) : (
                            !!card.comments && (
                                <span className="hidden md:inline shrink-0">
                                    {card.comments} {card.comments === 1 ? "comment" : "comments"}
                                </span>
                            )
                        )}
                    </span>
                </>
            ) : (
                <>
                    <span className="size-9 shrink-0 centered rounded-full bg-zinc-200 text-zinc-600">
                        <Icon size={18} />
                    </span>
                    <span className="flex-1 min-w-0 text-[13px] text-zinc-600">
                        <span className="block truncate text-[15px] font-medium text-black">
                            {kind === "pull" ? "Pull request" : "Issue"} #{number}
                        </span>
                        <span className="block truncate">
                            {owner}/{repo}
                        </span>
                        <span className="block">{isHidden ? "Private, or no longer there" : "No preview right now"}</span>
                    </span>
                </>
            )}
        </a>
    );
};

export default GithubCard;
