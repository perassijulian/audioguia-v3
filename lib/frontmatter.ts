import matter from "gray-matter";

const FRONTMATTER_LANGUAGE = /^\uFEFF?---(?!-)([^\n]*)/;
const YAML_NAMES = ["", "yaml", "yml"];

// gray-matter ejecuta el frontmatter marcado como JavaScript, así que se filtra antes de llamarlo.
function assertYamlFrontmatter(markdown: string) {
  const language = FRONTMATTER_LANGUAGE.exec(markdown)?.[1].trim() ?? "";
  if (!YAML_NAMES.includes(language.toLowerCase())) {
    throw new Error(`only YAML is allowed, found "${language}"`);
  }
}

export function parseYamlFrontmatter(markdown: string): {
  data: Record<string, unknown>;
  content: string;
} {
  assertYamlFrontmatter(markdown);
  // Con opciones, gray-matter no usa su caché, que oculta el error en la segunda lectura.
  const { data, content } = matter(markdown, {});
  return { data, content };
}
