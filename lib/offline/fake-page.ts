interface FakePage {
  version: string;
  scripts?: readonly string[];
  links?: readonly string[];
  data?: string;
  // Where the page data is cut. Each piece goes in its own <script>.
  cuts?: readonly number[];
}

const REACT_BLOCK = 4096;

const everyBlock = (length: number) =>
  Array.from({ length: Math.floor(length / REACT_BLOCK) }, (_, i) => (i + 1) * REACT_BLOCK);

const dataScript = (piece: string) => {
  const json = JSON.stringify([1, piece]).replace(/[<>&]/g, (char) =>
    `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  return `<script>self.__next_f.push(${json})</script>`;
};

// Like the page that Next.js writes: the tags first, and then the data in blocks that can be cut
// at any character.
export function fakePage({
  version,
  scripts = [],
  links = [],
  data = "",
  cuts = everyBlock(data.length),
}: FakePage): string {
  const starts = [0, ...cuts];
  return [
    '<!DOCTYPE html><html lang="es"><head>',
    ...links.map((href) => `<link rel="stylesheet" href="${href}" data-precedence="next"/>`),
    ...scripts.map((src) => `<script src="${src}" async=""></script>`),
    `</head><body><audio data-tour-version="${version}" preload="auto"></audio>`,
    ...starts.map((start, i) => dataScript(data.slice(start, starts[i + 1]))),
    "</body></html>",
  ].join("");
}
