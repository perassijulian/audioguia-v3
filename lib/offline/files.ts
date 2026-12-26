export interface OfflineFile {
  url: string;
  bytes: number;
}

// Every file that a tour needs to open and play without a connection, except its page.
export interface OfflineManifest {
  // Of the data that the live page receives, which is also written in that page.
  version: string;
  files: OfflineFile[];
}

export const CACHE_PREFIX = "audioguia:offline:";
export const cacheNameFor = (slug: string) => `${CACHE_PREFIX}v1:${slug}`;
export const livePathFor = (slug: string) => `/recorridos/${slug}/en-vivo`;
export const manifestPathFor = (slug: string) => `/recorridos/${slug}/archivos.json`;

const LIVE_PATH = /^\/recorridos\/[^/]+\/en-vivo$/;
const FILE_PATH = /^\/(?:audio|_next\/static(?!\/service-worker\/))\//;
const FILE_PATH_IN_HTML = /\/(?:audio|_next\/static)\/[^\s"'\\?#<>&]+\.\w+/g;

export const isLivePath = (pathname: string) => LIVE_PATH.test(pathname);
export const isFilePath = (pathname: string) => FILE_PATH.test(pathname);

// Covers the tags and also the page data, which names the audios and the code of each component.
export const filePathsIn = (html: string): string[] => [
  ...new Set(html.match(FILE_PATH_IN_HTML) ?? []),
];

export function hasEveryFile(
  { files }: OfflineManifest,
  urls: readonly string[],
  origin: string,
): boolean {
  const listed = new Set(files.map(({ url }) => new URL(url, origin).pathname));
  return urls
    .map((url) => new URL(url, origin))
    .filter((url) => url.origin === origin && isFilePath(url.pathname))
    .every(({ pathname }) => listed.has(pathname));
}
