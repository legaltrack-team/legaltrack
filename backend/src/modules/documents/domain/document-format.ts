import { posix } from 'node:path';
import { inflateRawSync } from 'node:zlib';

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ZIP_DIRECTORY_END = 0x06054b50;
const ZIP_DIRECTORY_ENTRY = 0x02014b50;
const ZIP_LOCAL_ENTRY = 0x04034b50;
const MAX_CONTENT_TYPES_BYTES = 256 * 1024;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const PDF_SIGNATURE = Buffer.from('%PDF-');

function zipDirectoryEnd(bytes: Buffer): number {
  const last = bytes.length - 22;
  for (let offset = last; offset >= Math.max(0, last - 0xffff); offset--) {
    if (
      bytes.readUInt32LE(offset) === ZIP_DIRECTORY_END &&
      offset + 22 + bytes.readUInt16LE(offset + 20) === bytes.length
    )
      return offset;
  }
  return -1;
}

function isDocx(bytes: Buffer): boolean {
  const end = zipDirectoryEnd(bytes);
  if (
    end < 0 ||
    bytes.readUInt32LE(0) !== ZIP_LOCAL_ENTRY ||
    bytes.readUInt32LE(end + 4) !== 0
  ) {
    return false;
  }
  const entries = bytes.readUInt16LE(end + 10);
  const directory = bytes.readUInt32LE(end + 16);
  if (
    entries !== bytes.readUInt16LE(end + 8) ||
    entries > 4096 ||
    directory + bytes.readUInt32LE(end + 12) !== end
  )
    return false;

  let contentTypes: Buffer | undefined;
  let hasDocument = false;
  let hasRelationships = false;
  let offset = directory;

  for (let index = 0; index < entries; index++) {
    if (offset + 46 > end || bytes.readUInt32LE(offset) !== ZIP_DIRECTORY_ENTRY)
      return false;
    const nameLength = bytes.readUInt16LE(offset + 28);
    const next =
      offset +
      46 +
      nameLength +
      bytes.readUInt16LE(offset + 30) +
      bytes.readUInt16LE(offset + 32);
    if (next > end) return false;
    const name = bytes.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (
      name === '[Content_Types].xml' ||
      name === 'word/document.xml' ||
      name === '_rels/.rels'
    ) {
      const local = bytes.readUInt32LE(offset + 42);
      if (
        local + 30 > directory ||
        bytes.readUInt32LE(local) !== ZIP_LOCAL_ENTRY
      )
        return false;
      const start =
        local +
        30 +
        bytes.readUInt16LE(local + 26) +
        bytes.readUInt16LE(local + 28);
      const packedSize = bytes.readUInt32LE(offset + 20);
      const size = bytes.readUInt32LE(offset + 24);
      const method = bytes.readUInt16LE(offset + 10);
      if (
        start + packedSize > directory ||
        (bytes.readUInt16LE(offset + 8) & 1) !== 0 ||
        (bytes.readUInt16LE(local + 6) & 1) !== 0 ||
        bytes.readUInt16LE(local + 8) !== method ||
        (method !== 0 && method !== 8) ||
        bytes.readUInt16LE(local + 26) !== nameLength ||
        bytes.toString('utf8', local + 30, local + 30 + nameLength) !== name ||
        packedSize === 0 ||
        size === 0 ||
        (method === 0 && size !== packedSize)
      )
        return false;
      if (name === 'word/document.xml') {
        if (hasDocument) return false;
        hasDocument = true;
      } else if (name === '_rels/.rels') {
        if (hasRelationships) return false;
        hasRelationships = true;
      } else {
        if (contentTypes || size > MAX_CONTENT_TYPES_BYTES) return false;
        const packed = bytes.subarray(start, start + packedSize);
        try {
          contentTypes =
            method === 0
              ? packed
              : inflateRawSync(packed, {
                  maxOutputLength: MAX_CONTENT_TYPES_BYTES,
                });
        } catch {
          return false;
        }
        if (contentTypes.length !== size) return false;
      }
    }
    offset = next;
  }

  const overrides = contentTypes
    ?.toString('utf8')
    .match(/<(?:[\w.-]+:)?Override\s+[^<>]*>/g);
  return (
    offset === end &&
    hasDocument &&
    hasRelationships &&
    !!overrides?.some(
      (tag) =>
        /\sPartName\s*=\s*["']\/word\/document\.xml["']/.test(tag) &&
        /\sContentType\s*=\s*["']application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document\.main\+xml["']/.test(
          tag,
        ),
    )
  );
}

export function detectDocumentMime(
  name: string,
  bytes: Buffer,
): string | undefined {
  switch (posix.extname(name).toLowerCase()) {
    case '.pdf':
      return bytes.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
        ? 'application/pdf'
        : undefined;
    case '.jpg':
    case '.jpeg':
      return bytes.subarray(0, JPG_SIGNATURE.length).equals(JPG_SIGNATURE)
        ? 'image/jpeg'
        : undefined;
    case '.png':
      return bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
        ? 'image/png'
        : undefined;
    case '.docx':
      return isDocx(bytes) ? DOCX : undefined;
    default:
      return undefined;
  }
}
