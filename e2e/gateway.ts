import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";

export interface Gateway {
  origin: string;
  cut(): Promise<void>;
}

// Stands between the browser and the app. Cutting it leaves the browser without a server for real,
// whatever the offline emulation of each browser reaches.
export async function openGateway(target: string): Promise<Gateway> {
  const { hostname, port } = new URL(target);

  const server = createServer((incoming, outgoing) => {
    const forwarded = request(
      { hostname, port, path: incoming.url, method: incoming.method, headers: incoming.headers },
      (answer) => {
        outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(outgoing);
      },
    );
    forwarded.on("error", () => outgoing.destroy());
    outgoing.on("close", () => forwarded.destroy());
    incoming.pipe(forwarded);
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));

  return {
    origin: `http://localhost:${(server.address() as AddressInfo).port}`,
    cut: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
