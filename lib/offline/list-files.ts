import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { Tour } from "../content/schema";
import type { OfflineFile } from "./files";

const NOT_FOR_THE_PAGE = /^service-worker\/|\.map$|\/_\w+Manifest\.js$/;

async function describeFile(file: string, urlPath: string): Promise<OfflineFile> {
  const { size } = await stat(file);
  return { url: `/${urlPath.split("/").map(encodeURIComponent).join("/")}`, bytes: size };
}

// All the build files and not only the ones in the page: the map code is loaded later, and nothing
// in the HTML names it.
async function listBuildFiles(staticDir: string): Promise<OfflineFile[]> {
  const entries = await readdir(staticDir, { recursive: true, withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(staticDir, path.join(entry.parentPath, entry.name)))
    .map((name) => name.split(path.sep).join("/"))
    .filter((name) => !NOT_FOR_THE_PAGE.test(name))
    .sort();
  if (names.length === 0) throw new Error(`no build files in ${staticDir}`);
  return Promise.all(
    names.map((name) => describeFile(path.join(staticDir, name), `_next/static/${name}`)),
  );
}

export async function listOfflineFiles(
  { points, audio }: Pick<Tour, "points" | "audio">,
  { staticDir, publicDir }: { staticDir: string; publicDir: string },
): Promise<OfflineFile[]> {
  const audioFiles = points.flatMap(({ id }) => audio[id]?.file ?? []);
  return [
    ...(await listBuildFiles(staticDir)),
    ...(await Promise.all(
      audioFiles.map((file) => describeFile(path.join(publicDir, file), file)),
    )),
  ];
}
