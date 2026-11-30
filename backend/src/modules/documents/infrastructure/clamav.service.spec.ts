import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { ClamavService } from './clamav.service';

describe('ClamAV INSTREAM client', () => {
  const bytes = Buffer.from('%PDF-1.7\n');
  const checksum = createHash('sha256').update(bytes).digest('hex');
  const expected = Buffer.alloc(10 + 4 + bytes.length + 4);
  expected.write('zINSTREAM\0');
  expected.writeUInt32BE(bytes.length, 10);
  bytes.copy(expected, 14);

  async function scan(reply?: string, timeout = 2000) {
    let received = Buffer.alloc(0);
    const server = createServer((socket) => {
      socket.on('data', (chunk) => {
        received = Buffer.concat([received, chunk]);
        if (received.equals(expected) && reply) {
          socket.write(reply.slice(0, 6));
          socket.end(reply.slice(6));
        }
      });
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const port = (server.address() as AddressInfo).port;
      const scanner = new ClamavService(
        new ConfigService({ CLAMAV_PORT: port }),
      );
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      });
      return await scanner.scan(
        stream,
        bytes.length,
        checksum,
        AbortSignal.timeout(timeout),
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  }

  it.each([
    ['stream: OK\0', 'CLEAN'],
    ['stream: Test-Signature FOUND\0', 'INFECTED'],
  ])('reads the framed verdict %s', async (response, verdict) => {
    await expect(scan(response)).resolves.toBe(verdict);
  });

  it('fails closed on scanner errors or timeouts', async () => {
    await expect(scan('stream: size limit exceeded ERROR\0')).rejects.toThrow(
      'valid scan verdict',
    );
    await expect(scan(undefined, 200)).rejects.toThrow();
  });
});
