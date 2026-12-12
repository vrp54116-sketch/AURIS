import type { BridgeArchiveManifest } from '@auris/contracts';

export type ZipEntryRecord = {
  name: string;
  method: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  isDir: boolean;
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateArchiveEntryPath(name: string): void {
  if (
    !name ||
    name.startsWith('/') ||
    name.startsWith('\\') ||
    name.includes('\\') ||
    name.includes('\0') ||
    name.includes(':')
  ) {
    throw new Error(`Unsafe archive path rejected: ${name}`);
  }
  const trimmed = name.replace(/\/+$/, '');
  if (!trimmed) throw new Error('Empty archive path rejected.');
  const parts = trimmed.split('/');
  for (const part of parts) {
    if (!part || part === '.' || part === '..') {
      throw new Error(`Zip-slip path component rejected: ${name}`);
    }
    if (part.startsWith('._') || part === '.DS_Store') {
      throw new Error(`OS metadata entry rejected: ${name}`);
    }
  }
  if (trimmed.endsWith('.map')) {
    throw new Error(`Source map entry forbidden in archive: ${name}`);
  }
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

export function parseZipEntries(bytes: Uint8Array): ZipEntryRecord[] {
  if (bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('Invalid ZIP file signature.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      const commentLen = u16(view, i + 20);
      if (i + 22 + commentLen === bytes.length) {
        eocdOffset = i;
        break;
      }
    }
  }
  if (eocdOffset < 0) throw new Error('ZIP central directory header not found.');
  const total = u16(view, eocdOffset + 10);
  const cdSize = u32(view, eocdOffset + 12);
  const cdOffset = u32(view, eocdOffset + 16);
  if (cdOffset + cdSize > bytes.length) {
    throw new Error('Corrupt ZIP central directory bounds.');
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries: ZipEntryRecord[] = [];
  let pos = cdOffset;
  for (let i = 0; i < total; i++) {
    if (u32(view, pos) !== 0x02014b50) {
      throw new Error('Invalid ZIP central directory entry.');
    }
    const method = u16(view, pos + 10);
    const entryCrc = u32(view, pos + 16);
    const compressedSize = u32(view, pos + 20);
    const uncompressedSize = u32(view, pos + 24);
    const nameLen = u16(view, pos + 28);
    const extraLen = u16(view, pos + 30);
    const commentLen = u16(view, pos + 32);
    const externalAttr = u32(view, pos + 38);
    const localHeaderOffset = u32(view, pos + 42);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    validateArchiveEntryPath(name);
    const unixMode = (externalAttr >>> 16) & 0o170000;
    if (unixMode === 0o120000) {
      throw new Error(`Symlink entry forbidden in archive: ${name}`);
    }
    entries.push({
      name,
      method,
      crc32: entryCrc,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      isDir: name.endsWith('/') || unixMode === 0o040000,
    });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function readZipEntryBytes(
  bytes: Uint8Array,
  entry: ZipEntryRecord,
): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const off = entry.localHeaderOffset;
  if (off + 30 > bytes.length || u32(view, off) !== 0x04034b50) {
    throw new Error(`Invalid local header for ${entry.name}`);
  }
  const nameLen = u16(view, off + 26);
  const extraLen = u16(view, off + 28);
  const start = off + 30 + nameLen + extraLen;
  const end = start + entry.compressedSize;
  if (end > bytes.length) {
    throw new Error(`Truncated ZIP payload for ${entry.name}`);
  }
  const payload = bytes.subarray(start, end);
  let out: Uint8Array;
  if (entry.method === 0) {
    out = payload;
  } else if (entry.method === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser DecompressionStream is unavailable for ZIP extraction.');
    }
    const copy = new Uint8Array(payload.byteLength);
    copy.set(payload);
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buffer = await new Response(stream).arrayBuffer();
    out = new Uint8Array(buffer);
  } else {
    throw new Error(`Unsupported ZIP compression method ${entry.method} in ${entry.name}`);
  }
  if (out.length !== entry.uncompressedSize) {
    throw new Error(`Size mismatch in ${entry.name}`);
  }
  if (crc32(out) !== entry.crc32) {
    throw new Error(`CRC-32 mismatch in ${entry.name}`);
  }
  return out;
}

export async function validateExtensionArchive(
  bytes: Uint8Array,
  expected: BridgeArchiveManifest,
): Promise<ZipEntryRecord[]> {
  const actualSha = await sha256Hex(bytes);
  if (actualSha !== expected.sha256) {
    throw new Error(
      'AURIS-Bridge.zip checksum mismatch. Rebuild with `pnpm bridge:zip` before saving.',
    );
  }
  const entries = parseZipEntries(bytes);
  let hasManifest = false;
  let files = 0;
  for (const entry of entries) {
    if (entry.isDir) continue;
    files++;
    if (entry.name === 'manifest.json') {
      hasManifest = true;
      const manifestRaw = new TextDecoder().decode(await readZipEntryBytes(bytes, entry));
      const parsed = JSON.parse(manifestRaw) as { manifest_version?: number; version?: string };
      if (parsed.manifest_version !== 3 || parsed.version !== expected.version) {
        throw new Error('manifest.json inside AURIS-Bridge.zip does not match build metadata.');
      }
    }
  }
  if (!hasManifest) {
    throw new Error('manifest.json is missing from the root of AURIS-Bridge.zip.');
  }
  if (files !== expected.files) {
    throw new Error('AURIS-Bridge.zip file count does not match verified manifest.');
  }
  return entries;
}

export type DirectoryHandleLike = {
  name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandleLike>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<{
    createWritable(): Promise<{ write(data: BufferSource): Promise<void>; close(): Promise<void> }>;
  }>;
};

export async function extractExtensionArchiveToDirectory(
  bytes: Uint8Array,
  expected: BridgeArchiveManifest,
  parentDir: DirectoryHandleLike,
): Promise<{ folderName: string; fileCount: number }> {
  const entries = await validateExtensionArchive(bytes, expected);
  const folderName = `AURIS-Bridge-${expected.version}`;
  const rootDir = await parentDir.getDirectoryHandle(folderName, { create: true });
  let fileCount = 0;
  for (const entry of entries) {
    validateArchiveEntryPath(entry.name);
    const parts = entry.name.replace(/\/+$/, '').split('/');
    let dir = rootDir;
    if (entry.isDir) {
      for (const segment of parts) {
        dir = await dir.getDirectoryHandle(segment, { create: true });
      }
      continue;
    }
    const fileName = parts.pop()!;
    for (const segment of parts) {
      dir = await dir.getDirectoryHandle(segment, { create: true });
    }
    const data = await readZipEntryBytes(bytes, entry);
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const handle = await dir.getFileHandle(fileName, { create: true });
    const writable = await handle.createWritable();
    await writable.write(copy);
    await writable.close();
    fileCount++;
  }
  return { folderName, fileCount };
}
