export const MIN_PASSWORD_LENGTH = 8;

/** What is wrong with a new password that was typed twice, or nothing. */
export const newPasswordProblem = (password: string, repeated: string): string | undefined => {
    if (password.length < MIN_PASSWORD_LENGTH) return `Please use at least ${MIN_PASSWORD_LENGTH} characters.`;
    if (password !== repeated) return "The two passwords don't match.";
    return undefined;
};
