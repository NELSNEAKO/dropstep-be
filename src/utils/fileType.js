const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(buf, bytes) {
  if (!buf || buf.length < bytes.length) return false;
  return bytes.every((b, i) => buf[i] === b);
}

export function detectImageType(buf) {
  if (startsWith(buf, JPEG)) return 'jpeg';
  if (startsWith(buf, PNG)) return 'png';
  if (
    buf &&
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}
