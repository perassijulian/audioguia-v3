import { describe, expect, it } from "vitest";
import { rangeResponse } from "./range";

const AUDIO = "0123456789";

const stored = (body = AUDIO) => new Response(body, { headers: { "Content-Type": "audio/mpeg" } });

describe("rangeResponse", () => {
  it.each([
    { header: "bytes=0-1", body: "01", contentRange: "bytes 0-1/10" },
    { header: "bytes=0-0", body: "0", contentRange: "bytes 0-0/10" },
    { header: "bytes=0-", body: AUDIO, contentRange: "bytes 0-9/10" },
    { header: "bytes=0-9", body: AUDIO, contentRange: "bytes 0-9/10" },
    { header: "bytes=4-6", body: "456", contentRange: "bytes 4-6/10" },
    { header: "bytes=9-", body: "9", contentRange: "bytes 9-9/10" },
    { header: "bytes=8-99", body: "89", contentRange: "bytes 8-9/10" },
    { header: "bytes=-3", body: "789", contentRange: "bytes 7-9/10" },
    { header: "bytes=-99", body: AUDIO, contentRange: "bytes 0-9/10" },
    { header: "Bytes=0-1 ", body: "01", contentRange: "bytes 0-1/10" },
  ])("$header answers 206 with $contentRange", async ({ header, body, contentRange }) => {
    const response = await rangeResponse(header, stored());
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe(contentRange);
    expect(response.headers.get("Content-Length")).toBe(String(body.length));
    expect(response.headers.get("Accept-Ranges")).toBe("bytes");
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(await response.text()).toBe(body);
  });

  it.each([
    { header: "bytes=10-", body: AUDIO },
    { header: "bytes=50-60", body: AUDIO },
    { header: "bytes=-0", body: AUDIO },
    { header: "bytes=0-", body: "" },
  ])("$header over $body.length bytes answers 416", async ({ header, body }) => {
    const response = await rangeResponse(header, stored(body));
    expect(response.status).toBe(416);
    expect(response.headers.get("Content-Range")).toBe(`bytes */${body.length}`);
    expect(await response.text()).toBe("");
  });

  it.each([null, "", "bytes=", "bytes=-", "bytes=5-2", "bytes=a-b", "bytes=0-1,4-5", "items=0-1"])(
    "%s is no usable range: answers the whole file",
    async (header) => {
      const response = await rangeResponse(header, stored());
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Range")).toBeNull();
      expect(await response.text()).toBe(AUDIO);
    },
  );
});
