import { createServer, request as httpRequest } from 'node:http';
import sirv from 'sirv';

const host = process.env.HOST ?? '0.0.0.0';
const port = Number(process.env.PORT ?? 4173);
const backend = new URL(process.env.API_PROXY_TARGET ?? 'http://backend:3000');
const serve = sirv('dist', { single: true });

createServer((incoming, outgoing) => {
  const requested = new URL(incoming.url ?? '/', 'http://localhost');
  const pathname = requested.pathname;
  if (
    pathname === '/docs' ||
    pathname.startsWith('/docs/') ||
    pathname === '/docs-json' ||
    pathname === '/auth' ||
    pathname.startsWith('/auth/')
  ) {
    const upstream = httpRequest(
      new URL(pathname + requested.search, backend),
      {
        method: incoming.method,
        headers: { ...incoming.headers, host: backend.host },
      },
      (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      },
    );
    upstream.on('error', () => {
      if (!outgoing.headersSent) outgoing.writeHead(502);
      outgoing.end();
    });
    incoming.pipe(upstream);
    return;
  }
  serve(incoming, outgoing);
}).listen(port, host);
