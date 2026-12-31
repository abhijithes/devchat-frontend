/** "Asha", "Asha and Ben" or "Asha, Ben and 2 more" */
export const listNames = (names: string[]) => {
    if (names.length <= 1) return names[0] ?? "Someone";
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
};
