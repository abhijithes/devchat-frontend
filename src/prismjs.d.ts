/** The one part of Prism that CodeMessage uses. */
declare module "prismjs" {
    const Prism: { highlightElement(element: Element): void };
    export default Prism;
}
