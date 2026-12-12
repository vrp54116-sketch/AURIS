import { describe, expect, it } from 'vitest';
import type { BridgeArchiveManifest } from '@auris/contracts';
import {
  crc32,
  extractExtensionArchiveToDirectory,
  sha256Hex,
  validateArchiveEntryPath,
  validateExtensionArchive,
  type DirectoryHandleLike,
} from './bridgeZip';

function buildStoredZip(entries: Array<[string, Uint8Array]>): Uint8Array {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const [name, data] of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    chunks.push(local, data);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);

    offset += local.length + data.length;
  }

  const cdSize = central.reduce((sum, c) => sum + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of [...chunks, ...central, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

describe('bridgeZip validation and safe extraction', () => {
  it('rejects zip-slip paths, source maps, and OS metadata entries', () => {
    for (const bad of ['../evil.js', '/etc/passwd', 'sub\\file.js', 'lab.js.map', '._manifest.json']) {
      expect(() => validateArchiveEntryPath(bad)).toThrow();
    }
    expect(() => validateArchiveEntryPath('manifest.json')).not.toThrow();
    expect(() => validateArchiveEntryPath('chunks/popup.js')).not.toThrow();
  });

  it('validates checksum and root manifest.json and extracts safely', async () => {
    const manifestBytes = new TextEncoder().encode(
      JSON.stringify({ manifest_version: 3, version: '0.1.0', name: 'AURIS Bridge' }),
    );
    const popupBytes = new TextEncoder().encode('console.log("ok");');
    const zipBytes = buildStoredZip([
      ['manifest.json', manifestBytes],
      ['chunks/popup.js', popupBytes],
    ]);
    const meta: BridgeArchiveManifest = {
      filename: 'AURIS-Bridge.zip',
      version: '0.1.0',
      extensionId: 'njoigpbnempdikkbjkghnpmoegpffkcp',
      sha256: await sha256Hex(zipBytes),
      bytes: zipBytes.length,
      files: 2,
      commit: 'test',
      dirty: false,
      manifestRoot: true,
    };

    const written = new Map<string, Uint8Array>();
    const makeDir = (prefix: string): DirectoryHandleLike => ({
      name: prefix,
      async getDirectoryHandle(name: string) {
        return makeDir(prefix ? `${prefix}/${name}` : name);
      },
      async getFileHandle(name: string) {
        const key = prefix ? `${prefix}/${name}` : name;
        return {
          async createWritable() {
            return {
              async write(data: BufferSource) {
                const view =
                  data instanceof ArrayBuffer
                    ? new Uint8Array(data)
                    : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
                written.set(key, view);
              },
              async close() {},
            };
          },
        };
      },
    });

    const result = await extractExtensionArchiveToDirectory(zipBytes, meta, makeDir('root'));
    expect(result).toEqual({ folderName: 'AURIS-Bridge-0.1.0', fileCount: 2 });
    expect(written.has('root/AURIS-Bridge-0.1.0/manifest.json')).toBe(true);
    expect(written.has('root/AURIS-Bridge-0.1.0/chunks/popup.js')).toBe(true);

    const badMeta = { ...meta, sha256: '0'.repeat(64) };
    await expect(validateExtensionArchive(zipBytes, badMeta)).rejects.toThrow(/checksum/);
  });
});
