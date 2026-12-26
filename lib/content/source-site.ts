import { z } from "zod";

const ARCHIVED_PATH = /^\/(?:web|save|wayback)\/(?:(?:\d+[a-z_]*\*?|\*)\/)?(.*)$/i;
const SECOND_LEVEL_NAMES = "ac co com edu gob gouv gov govt gub int mil net org tur".split(" ");

/** Archivos y espejos que no dicen de forma confiable qué sitio copiaron. */
const MIRRORS = [
  "archive.ph",
  "archive.today",
  "archive.is",
  "archive.li",
  "archive.vn",
  "archive.fo",
  "archive.md",
  "ghostarchive.org",
  "perma.cc",
  "webcitation.org",
  "translate.goog",
  "translate.google.com",
  "cdn.ampproject.org",
  "webcache.googleusercontent.com",
  "cc.bingj.com",
];

/** Plataformas donde cada subdominio es de otra persona. Blogspot repite el blog en cada país. */
const HOSTED_SITE =
  /(?:^|\.)([^.]+)\.(?:(blogspot)\.(?:com|[a-z]{2}|com?\.[a-z]{2})|(wordpress\.com|github\.io|substack\.com|tumblr\.com|weebly\.com))$/;

const isUnder = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function isWayback({ hostname, pathname }: URL): boolean {
  if (isUnder(hostname, "web.archive.org") || isUnder(hostname, "wayback.archive.org")) return true;
  return isUnder(hostname, "archive.org") && ARCHIVED_PATH.test(pathname);
}

/** La dirección que copió Wayback, o `null` si no se puede leer. */
function archivedOriginal({ pathname, search }: URL): URL | null {
  const address = ARCHIVED_PATH.exec(pathname)?.[1] ?? "";
  const isEncoded = /^https?%3a/i.test(address);
  let original = address + search;
  try {
    if (isEncoded) original = decodeURIComponent(original);
  } catch {
    return null;
  }
  return parseUrl(`https://${original.replace(/^https?:\/*/i, "")}`);
}

/** Nombre del sitio original, después de abrir las copias de Wayback. */
function originalHost(url: string): string | null {
  let page = parseUrl(url);
  while (page && isWayback(page)) page = archivedOriginal(page);
  const host = page?.hostname.replace(/\.$/, "");
  return host && z.regexes.domain.test(host) ? host : null;
}

/** Una copia de Wayback tiene que decir qué página copió. */
export function hasReadableOriginal(url: string): boolean {
  const page = parseUrl(url);
  return !page || !isWayback(page) || originalHost(url) !== null;
}

/** Sitio que publicó la página, sin subdominios ni copias. `null` si no se puede saber. */
export function sourceSite(url: string): string | null {
  const host = originalHost(url);
  if (!host) return null;
  if (MIRRORS.some((mirror) => isUnder(host, mirror))) return null;

  const [, name, blogspot, platform] = HOSTED_SITE.exec(host) ?? [];
  if (name && name !== "www") return `${name}.${blogspot ?? platform}`;

  const labels = host.split(".");
  const [secondLevel, country] = labels.slice(-2);
  const hasCountrySuffix = country.length === 2 && SECOND_LEVEL_NAMES.includes(secondLevel);
  return labels.slice(hasCountrySuffix ? -3 : -2).join(".");
}
