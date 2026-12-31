/** The same name always gets the same of so many colors. */
export const colorNumber = (name: string, colors: number) => [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors;
