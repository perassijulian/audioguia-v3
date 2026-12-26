const SINGLE_RANGE = /^bytes=(\d*)-(\d*)$/i;

interface ByteRange {
  start: number;
  end: number;
}

// `null` when the header is not one valid range: the standard says to ignore it.
function parseRange(header: string | null, size: number): ByteRange | null {
  const [, first = "", last = ""] = header?.trim().match(SINGLE_RANGE) ?? [];
  if (first === "" && last === "") return null;
  if (first === "") return { start: Math.max(size - Number(last), 0), end: size - 1 };

  const start = Number(first);
  if (last !== "" && Number(last) < start) return null;
  return { start, end: last === "" ? size - 1 : Math.min(Number(last), size - 1) };
}

// Safari only plays audio from a server that answers ranges, and the cache does not.
export async function rangeResponse(
  rangeHeader: string | null,
  stored: Response,
): Promise<Response> {
  const body = await stored.blob();
  const type = stored.headers.get("Content-Type") ?? "";
  const headers = new Headers({ "Accept-Ranges": "bytes", "Content-Type": type });
  const range = parseRange(rangeHeader, body.size);

  if (range === null) {
    headers.set("Content-Length", String(body.size));
    return new Response(body, { headers });
  }
  if (range.start >= body.size) {
    headers.set("Content-Range", `bytes */${body.size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = range;
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Content-Range", `bytes ${start}-${end}/${body.size}`);
  return new Response(body.slice(start, end + 1, type), { status: 206, headers });
}
