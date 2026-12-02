import http from 'node:http';
import type { AddressInfo, Server } from 'node:net';

export async function listen(server: Server, port = 0): Promise<number> {
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}

export function httpServer(): http.Server {
  return http.createServer((_request, response) => {
    response.writeHead(404);
    response.end();
  });
}

export function close(server: Server): Promise<void> {
  return new Promise((resolve) => {
    (server as http.Server).closeAllConnections?.();
    server.close(() => resolve());
  });
}
