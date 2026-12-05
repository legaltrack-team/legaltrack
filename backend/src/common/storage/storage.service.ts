// path: backend/src/common/storage/storage.service.ts
import 'multer';
import { Injectable, BadRequestException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';

export interface UploadFileOptions {
  folder: string;
  allowedExtensions: string[];
  allowedMimeTypes?: string[];
  maxSizeBytes: number;
  bucket?: string;
}

@Injectable()
export class StorageService {
  private readonly s3: S3Client;
  private readonly defaultBucket: string;
  private readonly endpoint: string;

  constructor(private readonly config: ConfigService) {
    this.defaultBucket = this.config.get<string>('S3_BUCKET') || 'legaltrack-credentials';
    this.endpoint = this.config.get<string>('S3_ENDPOINT') || 'http://127.0.0.1:8333';
    this.s3 = new S3Client({
      endpoint: this.endpoint,
      region: this.config.get<string>('S3_REGION') || 'us-east-1',
      credentials: {
        accessKeyId: this.config.get<string>('S3_ACCESS_KEY') || 'dummy_key',
        secretAccessKey: this.config.get<string>('S3_SECRET_KEY') || 'dummy_secret',
      },
      forcePathStyle: true,
    });
  }

  async uploadFile(file: Express.Multer.File, options: UploadFileOptions): Promise<string> {
    if (!file) {
      throw new BadRequestException('Файл не передан');
    }

    if (file.size > options.maxSizeBytes) {
      const maxMb = (options.maxSizeBytes / (1024 * 1024)).toFixed(1);
      throw new BadRequestException(`Размер файла превышает допустимый лимит (${maxMb} МБ)`);
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const normalizedAllowedExt = options.allowedExtensions.map((e) =>
      e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`,
    );

    if (!normalizedAllowedExt.includes(ext)) {
      throw new BadRequestException(
        `Недопустимый формат файла. Разрешены: ${normalizedAllowedExt.join(', ')}`,
      );
    }

    if (options.allowedMimeTypes && !options.allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
      throw new BadRequestException(`Недопустимый MIME-тип файла: ${file.mimetype}`);
    }

    const bucket = options.bucket || this.defaultBucket;
    const key = `${options.folder}/${uuidv4()}${ext}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    return key;
  }

  async uploadImage(file: Express.Multer.File, folder: string, maxSizeMb = 5): Promise<string> {
    return this.uploadFile(file, {
      folder,
      allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxSizeBytes: maxSizeMb * 1024 * 1024,
    });
  }

  async putObject(bucket: string, key: string, body: Buffer, mime: string, signal: AbortSignal) {
    await this.s3.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: mime }),
      { abortSignal: signal },
    );
  }

  async getObject(bucket: string, key: string, signal: AbortSignal) {
    const { Body } = await this.s3.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { abortSignal: signal },
    );
    if (!Body) throw new Error('S3 returned an empty response body');
    return Body.transformToWebStream();
  }

  async deleteObject(bucket: string, key: string, signal: AbortSignal) {
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: key }),
      { abortSignal: signal },
    );
  }

  async presignDownload(bucket: string, key: string, expiresIn: number) {
    const url = new URL(
      this.config.get<string>('S3_DOWNLOAD_ENDPOINT') || this.endpoint,
    );
    const objectPath = [bucket, ...key.split('/')]
      .map((part) => encodeURIComponent(part))
      .join('/');
    url.pathname = `${url.pathname.replace(/\/$/, '')}/${objectPath}`;
    const signer = await this.s3.config.signer();
    // The S3 SigV4 signer provides presign, while the SDK's generic signer interface only exposes sign.
    const s3Signer = signer as typeof signer & {
      presign?: (
        request: Parameters<typeof signer.sign>[0],
        options: { expiresIn: number },
      ) => ReturnType<typeof signer.sign>;
    };
    if (!s3Signer.presign) {
      throw new Error('The S3 signer does not support presigning');
    }
    const signed = await s3Signer.presign(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port ? Number(url.port) : undefined,
        method: 'GET',
        path: url.pathname,
        headers: { host: url.host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD' },
        query: { 'response-content-disposition': 'attachment' },
      },
      { expiresIn },
    );
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(signed.query ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) {
        query.append(key, item ?? '');
      }
    }
    url.search = query.toString();
    return url.href;
  }
}
