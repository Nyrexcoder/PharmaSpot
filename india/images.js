'use strict';
const crypto = require('node:crypto');
function decodeImage(value) {
  const fail = () => { throw Object.assign(new Error('Choose a valid PNG, JPEG or WebP image up to 512 KB after resizing'), { status: 400 }); };
  if (typeof value !== 'string' || value.length > 720000) fail();
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) fail();
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > 512 * 1024 || bytes.toString('base64') !== match[2]) fail();
  const mime = match[1];
  const valid = mime === 'image/png' ? bytes.length >= 45 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR' && bytes.toString('ascii', bytes.length - 8, bytes.length - 4) === 'IEND'
    : mime === 'image/jpeg' ? bytes.length >= 20 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217
      : bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16));
  if (!valid) fail();
  return { id: crypto.createHash('sha256').update(bytes).digest('hex'), mime, bytes };
}
module.exports = { decodeImage };
