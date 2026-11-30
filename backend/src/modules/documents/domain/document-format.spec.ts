import { deflateRawSync } from 'node:zlib';
import { detectDocumentMime } from './document-format';

function zip(entries: Record<string, string>): Buffer {
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [path, text] of Object.entries(entries)) {
    const name = Buffer.from(path);
    const data = deflateRawSync(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(Buffer.byteLength(text), 22);
    local.writeUInt16LE(name.length, 26);
    files.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(Buffer.byteLength(text), 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(Buffer.concat(directory).length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, ...directory, end]);
}

describe('Document format detection', () => {
  it.each([
    ['file.PDF', Buffer.from('%PDF-1.7\n'), 'application/pdf'],
    ['file.jpeg', Buffer.from('ffd8ffe0', 'hex'), 'image/jpeg'],
    ['file.PNG', Buffer.from('89504e470d0a1a0a', 'hex'), 'image/png'],
  ])('recognizes %s by its bytes', (name, content, mime) => {
    expect(detectDocumentMime(name, content)).toBe(mime);
  });

  it('accepts a DOCX package and rejects an ordinary ZIP and a truncated package', () => {
    const content = zip({
      '[Content_Types].xml':
        '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      'word/document.xml': '<w:document/>',
      '_rels/.rels': '<Relationships/>',
    });
    expect(detectDocumentMime('file.docx', content)).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(
      detectDocumentMime(
        'file.docx',
        zip({ 'word/document.xml': '<w:document/>' }),
      ),
    ).toBeUndefined();
    expect(
      detectDocumentMime('file.docx', content.subarray(0, -1)),
    ).toBeUndefined();
  });

  it('rejects mismatched signatures and unsupported file extensions', () => {
    expect(
      detectDocumentMime('file.pdf', Buffer.from('ffd8ffe0', 'hex')),
    ).toBeUndefined();
    expect(
      detectDocumentMime('file.exe', Buffer.from('%PDF-1.7\n')),
    ).toBeUndefined();
    expect(
      detectDocumentMime('file.pdf', Buffer.from('a55044462d', 'hex')),
    ).toBeUndefined();
  });
});
