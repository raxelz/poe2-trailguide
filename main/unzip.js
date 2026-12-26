'use strict';
// Unpacks the update zip where there is no tool that can be counted on for it (Linux). Plain files and folders only, stored or deflated.
const fs = require('fs'), path = require('path'), zlib = require('zlib');

function unzip(file, to) {
  const data = fs.readFileSync(file), root = path.resolve(to);
  const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); // "end of central directory"
  if (end < 0) throw new Error('not a zip file');
  let at = data.readUInt32LE(end + 16); // where the list of files starts
  for (let n = data.readUInt16LE(end + 10); n > 0; n--) {
    if (data.readUInt32LE(at) !== 0x02014b50) throw new Error('damaged zip file');
    const method = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20), nameLen = data.readUInt16LE(at + 28);
    const local = data.readUInt32LE(at + 42), name = data.toString('utf8', at + 46, at + 46 + nameLen);
    at += 46 + nameLen + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
    const out = path.resolve(root, name);
    if (!out.startsWith(root + path.sep)) throw new Error('unsafe path in zip file: ' + name);
    if (name.endsWith('/')) { fs.mkdirSync(out, { recursive: true }); continue; }
    if (method !== 0 && method !== 8) throw new Error('unsupported zip file');
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const body = data.subarray(start, start + size);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, method === 8 ? zlib.inflateRawSync(body) : body);
  }
}

module.exports = { unzip };
