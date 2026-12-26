export interface OfflineFile {
  url: string;
  bytes: number;
}

// Every file that a tour needs to open and play without a connection, except its page.
export interface OfflineManifest {
  // Of the data that the live page receives. The page has it in `data-tour-version`.
  version: string;
  files: OfflineFile[];
}

export const CACHE_PREFIX = "audioguia:offline:";
export const cacheNameFor = (slug: string) => `${CACHE_PREFIX}v1:${slug}`;
export const livePathFor = (slug: string) => `/recorridos/${slug}/en-vivo`;
export const manifestPathFor = (slug: string) => `/recorridos/${slug}/archivos.json`;

const LIVE_PATH = /^\/recorridos\/[^/]+\/en-vivo$/;
const FILE_PATH = /^\/(?:audio|_next\/static(?!\/service-worker\/))\//;

export const isLivePath = (pathname: string) => LIVE_PATH.test(pathname);
export const isFilePath = (pathname: string) => FILE_PATH.test(pathname);

function filesOutside(
  { files }: OfflineManifest,
  urls: readonly string[],
  origin: string,
): string[] {
  const listed = new Set(files.map(({ url }) => new URL(url, origin).pathname));
  return urls
    .map((url) => new URL(url, origin))
    .filter((url) => url.origin === origin && isFilePath(url.pathname))
    .map(({ pathname }) => pathname)
    .filter((pathname) => !listed.has(pathname));
}

export const hasEveryFile = (
  manifest: OfflineManifest,
  urls: readonly string[],
  origin: string,
): boolean => filesOutside(manifest, urls, origin).length === 0;

const TAG_URL = /<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g;
const TAG_VERSION = /<audio\b[^>]*?\sdata-tour-version="([^"]+)"/;

// Why a page and a list are not from the same version, or `null` if they are.
//
// Reads only the tags. The data of the page is also in the HTML, but React cuts it in blocks of up
// to 4096 bytes, at any character, and Next.js writes each one in its own script: a path or a
// version there can be split. The version already covers what the data names, like the audios.
export function pageProblem(
  html: string,
  manifest: OfflineManifest,
  origin: string,
): string | null {
  const version = TAG_VERSION.exec(html)?.[1];
  if (version === undefined) return "the page has no data-tour-version";
  if (version !== manifest.version) {
    return `the page has the version ${version} and the list has ${manifest.version}`;
  }
  const urls = Array.from(html.matchAll(TAG_URL), ([, url]) => url);
  const unlisted = filesOutside(manifest, urls, origin);
  return unlisted.length === 0
    ? null
    : `the page uses files that are not in the list: ${unlisted.join(", ")}`;
}
