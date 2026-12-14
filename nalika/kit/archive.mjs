// Stored (uncompressed) ZIP for a small, known group of text assets. No CDN or build step.
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function checksum(bytes) {
  let n = 0xffffffff;
  for (const byte of bytes) n = crcTable[(n ^ byte) & 255] ^ (n >>> 8);
  return ~n;
}
function header(...items) {
  const view = new DataView(new ArrayBuffer(items.reduce((sum, item) => sum + (Array.isArray(item) ? 4 : 2), 0)));
  let pos = 0;
  for (const item of items) {
    if (Array.isArray(item)) { view.setUint32(pos, item[0], true); pos += 4; }
    else { view.setUint16(pos, item, true); pos += 2; }
  }
  return view.buffer;
}
export function archive(files) {
  const entries = [], central = [];
  let offset = 0, size = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = encoder.encode(path), bytes = encoder.encode(text);
    const common = [20, 0x800, 0, 0, 33, [checksum(bytes)], [bytes.length], [bytes.length], name.length, 0];
    const local = header([0x04034b50], ...common);
    const directory = header([0x02014b50], 20, ...common, 0, 0, 0, [0], [offset]);
    entries.push(local, name, bytes);
    central.push(directory, name);
    offset += local.byteLength + name.length + bytes.length;
    size += directory.byteLength + name.length;
  }
  const count = Object.keys(files).length;
  return new Blob([...entries, ...central, header([0x06054b50], 0, 0, count, count, [size], [offset], 0)],
    { type: 'application/zip' });
}
export function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
