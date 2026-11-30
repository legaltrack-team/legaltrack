import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createConnection, type Socket } from 'node:net';

@Injectable()
export class ClamavService {
  constructor(private readonly config: ConfigService) {}

  async scan(
    stream: ReadableStream<Uint8Array>,
    expectedSize: number,
    expectedChecksum: string,
    signal: AbortSignal,
  ): Promise<'CLEAN' | 'INFECTED'> {
    const reader = stream.getReader();
    let socket: Socket | undefined;
    try {
      socket = createConnection({
        host: this.config.get<string>('CLAMAV_HOST') || '127.0.0.1',
        port: Number(this.config.get('CLAMAV_PORT') ?? 3310),
        signal,
      });
      const [verdict] = await Promise.all([
        this.readVerdict(socket),
        this.sendFile(socket, reader, expectedSize, expectedChecksum),
      ]);
      return verdict;
    } finally {
      socket?.destroy();
      await reader.cancel().catch(() => undefined);
    }
  }

  private readVerdict(socket: Socket): Promise<'CLEAN' | 'INFECTED'> {
    return new Promise((resolve, reject) => {
      let reply = '';
      socket.setEncoding('utf8');
      socket.once('error', reject);
      socket.once('close', () =>
        reject(new Error('ClamAV closed without a verdict')),
      );
      socket.on('data', (chunk: string) => {
        reply += chunk;
        if (reply.length > 2048) {
          reject(new Error('ClamAV response exceeded the limit'));
        } else if (reply.includes('\0')) {
          if (reply === 'stream: OK\0') resolve('CLEAN');
          else if (/^stream: [^\0\r\n]+ FOUND\0$/.test(reply))
            resolve('INFECTED');
          else reject(new Error('ClamAV did not return a valid scan verdict'));
        }
      });
    });
  }

  private async sendFile(
    socket: Socket,
    reader: ReadableStreamDefaultReader<Uint8Array>,
    expectedSize: number,
    expectedChecksum: string,
  ) {
    const hash = createHash('sha256');
    let size = 0;
    await once(socket, 'connect');
    await this.write(socket, Buffer.from('zINSTREAM\0'));
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > expectedSize)
        throw new Error('Stored document is larger than expected');
      hash.update(value);
      for (let offset = 0; offset < value.length; offset += 64 * 1024) {
        const chunk = value.subarray(offset, offset + 64 * 1024);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length);
        await this.write(socket, length);
        await this.write(socket, chunk);
      }
    }
    if (size !== expectedSize || hash.digest('hex') !== expectedChecksum) {
      throw new Error('Stored document does not match the upload');
    }
    await this.write(socket, Buffer.alloc(4));
  }

  private write(socket: Socket, bytes: Uint8Array): Promise<void> {
    return new Promise((resolve, reject) => {
      socket.write(bytes, (error) => (error ? reject(error) : resolve()));
    });
  }
}
