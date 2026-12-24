/* A small ZIP writer: deflate, UTF-8 names, no dependencies. */
import zlib from 'node:zlib';
export interface PackFile { path: string; data: Buffer }
export function zip(files: PackFile[]): Buffer {
  const parts: Buffer[] = [], dir: Buffer[] = []; let at = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = Buffer.from(f.path, 'utf8'), small = zlib.deflateRawSync(f.data, { level: 6 }), store = small.length >= f.data.length, body = store ? f.data : small;
    const h = Buffer.alloc(26); // the part both headers share
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x0800, 2); h.writeUInt16LE(store ? 0 : 8, 4); h.writeUInt16LE(time, 6); h.writeUInt16LE(date, 8);
    h.writeUInt32LE(zlib.crc32(f.data), 10); h.writeUInt32LE(body.length, 14); h.writeUInt32LE(f.data.length, 18); h.writeUInt16LE(name.length, 22);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6); c.writeUInt32LE(at, 42);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), h, name, body); dir.push(c, name);
    at += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, cd, end]);
}
