// GIF89a for a validated Dotmint sprite. The global palette reserves index 0
// for transparency, so even a black ink stays distinct from an empty pixel.
function encodeGIF(sprite, scale = 1) {
  if (![1, 2, 4, 8].includes(scale)) throw new RangeError("Invalid GIF scale");
  const { palette, frames } = sprite;
  const width = frames[0].rows[0].length * scale;
  const height = frames[0].rows.length * scale;
  const keys = Object.keys(palette);
  const bits = Math.ceil(Math.log2(keys.length + 1));
  const indices = new Uint8Array(128);
  keys.forEach((key, i) => { indices[key.charCodeAt(0)] = i + 1; });

  let output = new Uint8Array(4096);
  let size = 0;
  function byte(value) {
    if (size === output.length) {
      const larger = new Uint8Array(size * 2);
      larger.set(output);
      output = larger;
    }
    output[size++] = value;
  }
  function word(value) {
    byte(value);
    byte(value >> 8);
  }
  function bytes(...values) {
    for (const value of values) byte(value);
  }
  function ascii(value) {
    for (const ch of value) byte(ch.charCodeAt(0));
  }

  ascii("GIF89a");
  word(width);
  word(height);
  bytes(0xf0 | (bits - 1), 0, 0); // Global table, background index, aspect ratio.
  bytes(0, 0, 0); // Transparent entry.
  for (const key of keys) {
    const rgb = parseInt(palette[key].slice(1), 16);
    bytes(rgb >> 16, rgb >> 8, rgb);
  }
  for (let i = keys.length + 1; i < (1 << bits); i++) bytes(0, 0, 0);
  bytes(0x21, 0xff, 11);
  ascii("NETSCAPE2.0");
  bytes(3, 1, 0, 0, 0); // Loop forever.

  // LZW dictionary keyed by (prefix code, next palette index). Scale pixels
  // as they enter the compressor instead of allocating enlarged frame buffers.
  const dictionary = new Uint16Array(4096 << bits);
  const minimum = Math.max(2, bits);
  const clear = 1 << minimum;
  const end = clear + 1;
  function compress(rows) {
    byte(minimum);
    let block = size;
    byte(0); // Fill in each sub-block's length once its data has been written.
    function data(value) {
      if (size - block === 256) {
        output[block] = 255;
        block = size;
        byte(0);
      }
      byte(value);
    }

    let buffer = 0, pending = 0;
    let next = end + 1, length = minimum + 1;
    function emit(code) {
      buffer |= code << pending;
      pending += length;
      while (pending >= 8) {
        data(buffer);
        buffer >>>= 8;
        pending -= 8;
      }
      // The decoder learns each new entry one code later than the encoder.
      if (next === (1 << length) && length < 12) length++;
    }

    dictionary.fill(0);
    emit(clear);
    let prefix = indices[rows[0].charCodeAt(0)];
    for (let y = 0; y < height; y++) {
      const row = rows[Math.floor(y / scale)];
      for (let x = y === 0 ? 1 : 0; x < width; x++) {
        const index = indices[row.charCodeAt(Math.floor(x / scale))];
        const key = (prefix << bits) | index;
        if (dictionary[key]) {
          prefix = dictionary[key];
          continue;
        }
        emit(prefix);
        if (next < 4096) {
          dictionary[key] = next++;
        } else {
          emit(clear);
          dictionary.fill(0);
          next = end + 1;
          length = minimum + 1;
        }
        prefix = index;
      }
    }
    emit(prefix);
    emit(end);
    if (pending) data(buffer);
    output[block] = size - block - 1;
    byte(0);
  }

  for (const frame of frames) {
    bytes(0x21, 0xf9, 4, 0x09); // Restore background after each transparent frame.
    word(frame.ms / 10);
    bytes(0, 0); // Transparent index and end of control block.
    bytes(0x2c, 0, 0, 0, 0); // Image at (0, 0).
    word(width);
    word(height);
    byte(0);
    compress(frame.rows);
  }
  byte(0x3b);
  return output.slice(0, size);
}
