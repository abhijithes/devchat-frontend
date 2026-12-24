/** The line under a field appears while it is being edited. */
export const fieldStyle = (isEditing: boolean) =>
    `bg-transparent text-lg outline-none transition-all duration-200 ${
        isEditing ? "border-b-2 border-blue-500 pb-1" : "border-b border-transparent"
    }`;
