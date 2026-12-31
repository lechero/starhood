import type { IncomingMessage, ServerResponse } from 'node:http';

export function unchanged(
  req: Pick<IncomingMessage, 'headers'>,
  res: Pick<ServerResponse, 'statusCode'> & {
    setHeader(name: string, value: string): unknown;
    removeHeader(name: string): void;
    end(): unknown;
  },
  file: string,
  stats: { size: number; mtimeMs: number },
): Promise<boolean>;
