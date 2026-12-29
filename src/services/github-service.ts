import { endpoints } from "../constant/constant";
import type { GithubAnswer } from "../types/github";
import api from "../utils/axios";

interface Link {
    owner: string;
    repo: string;
    kind: string;
    number: string;
}

export const getGithubCard = async ({ owner, repo, kind, number }: Link): Promise<GithubAnswer> => {
    const { data } = await api.get<GithubAnswer>(endpoints.githubCard, { params: { owner, repo, kind, number } });
    return data;
};
