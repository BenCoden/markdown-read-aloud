import { unified } from "unified";
import remarkRehype from "remark-rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Root } from "mdast";

/** Allows the data-block-id attribute through sanitizing; everything else uses the GitHub-style default schema. */
const schema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "dataBlockId"]
  }
};

/** Renders an mdast tree (already annotated by parseMarkdown) to sanitized HTML. */
export function renderHtml(tree: Root): string {
  const processor = unified().use(remarkRehype).use(rehypeSanitize, schema).use(rehypeStringify);
  const hast = processor.runSync(tree);
  return processor.stringify(hast);
}
