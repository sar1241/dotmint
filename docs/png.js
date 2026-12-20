// Static PNGs are decoded locally. Each opened sheet owns an immutable pixel
// snapshot so changing the grid or drawing an overlay cannot alter the source.
const spritePNG = (() => {
  const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const limit = 4096;
  const invalid = "올바른 PNG 파일을 선택하세요. 파일이 손상되었거나 PNG 형식이 아니에요.";

  // Check the dimensions before invoking the decoder. Some browsers accept
  // truncated files, so also check chunk boundaries, checksums and the end.
  function inspect(bytes) {
    const signature = [137,80,78,71,13,10,26,10];
    if (bytes.length < 45 || signature.some((v,i) => bytes[i] !== v)) throw Error(invalid);
    const data = new DataView(bytes.buffer);
    if (data.getUint32(8) !== 13 || data.getUint32(12) !== 0x49484452) throw Error(invalid);
    const width = data.getUint32(16), height = data.getUint32(20);
    if (!width || !height) throw Error(invalid);
    if (width > limit || height > limit) throw Error("PNG는 가로와 세로가 각각 4096px 이하여야 해요.");

    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
      table[i] = c;
    }
    let hasPixels = false;
    for (let p = 8; p + 12 <= bytes.length;) {
      const size = data.getUint32(p), end = p + size + 8;
      if (end + 4 > bytes.length) throw Error(invalid);
      let crc = 0xffffffff;
      for (let i = p + 4; i < end; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 255];
      if ((~crc >>> 0) !== data.getUint32(end)) throw Error(invalid);
      const type = String.fromCharCode(...bytes.subarray(p+4, p+8));
      if (type === "acTL") throw Error("움직이는 PNG는 한 장의 스프라이트 시트로 변환한 뒤 열어 주세요.");
      if (type === "IDAT") hasPixels = true;
      p = end + 4;
      if (type === "IEND") {
        if (size || !hasPixels || p !== bytes.length) throw Error(invalid);
        return {width, height};
      }
    }
    throw Error(invalid);
  }

  // Keep exact pixel-art colors. For photographic inputs, cap memory with
  // five bits per channel and use the original RGB sums within each bin.
  function histogram(pixels, mask = 0xffffff) {
    const bins = new Map();
    for (const rgb of pixels) {
      if (rgb < 0) continue;
      const key = rgb & mask;
      if (!bins.has(key)) {
        if (mask === 0xffffff && bins.size === 4096) return histogram(pixels, 0xf8f8f8);
        bins.set(key, {color:[0,0,0], count:0});
      }
      const bin = bins.get(key);
      bin.color[0] += rgb >> 16;
      bin.color[1] += (rgb >> 8) & 255;
      bin.color[2] += rgb & 255;
      bin.count++;
    }
    for (const bin of bins.values()) bin.color = bin.color.map(v => v / bin.count);
    return {bins, mask};
  }

  // Split the region with the largest frequency-weighted error along its
  // most variable channel, then assign each bin to its closest swatch.
  const weights = [3, 4, 2];
  function region(items) {
    const mean = [0,0,0], error = [0,0,0];
    let count = 0;
    for (const {color, count:n} of items) {
      count += n;
      for (let i = 0; i < 3; i++) mean[i] += color[i] * n;
    }
    for (let i = 0; i < 3; i++) mean[i] /= count;
    for (const {color, count:n} of items) {
      for (let i = 0; i < 3; i++) error[i] += n * weights[i] * (color[i] - mean[i]) ** 2;
    }
    const score = items.length === 1 ? 0 : Math.max(...error);
    return {items, mean, score, axis:error.indexOf(score)};
  }

  function reduceColors(items) {
    const boxes = [region(items)];
    while (boxes.length < letters.length) {
      const box = boxes.reduce((a,b) => a.score >= b.score ? a : b);
      if (!box.score) break;
      const left = [], right = [], k = box.axis;
      for (const item of box.items) (item.color[k] <= box.mean[k] ? left : right).push(item);
      boxes.splice(boxes.indexOf(box), 1, region(left), region(right));
    }
    const colors = boxes.map(b => b.mean.map(Math.round));
    for (const item of items) {
      let best = Infinity, match;
      for (const color of colors) {
        let d = 0;
        for (let i = 0; i < 3; i++) d += weights[i] * (item.color[i] - color[i]) ** 2;
        if (d < best) { best = d; match = color; }
      }
      item.color = match;
    }
  }

  function encode(pixels, width, height, ms, translucent) {
    const {bins, mask} = histogram(pixels);
    const quantized = bins.size > letters.length || mask !== 0xffffff;
    if (bins.size > letters.length) reduceColors([...bins.values()]);
    const palette = {}, codes = new Map();
    for (const bin of bins.values()) {
      const hex = "#" + bin.color.map(n => Math.round(n).toString(16).padStart(2,"0")).join("");
      if (!codes.has(hex)) codes.set(hex, letters[codes.size]);
      bin.code = codes.get(hex);
      palette[bin.code] = hex;
    }
    // A fully transparent sheet can still be opened and drawn on.
    if (!bins.size) palette.a = "#000000";
    const frames = [];
    for (let p = 0; p < pixels.length;) {
      const rows = [];
      for (let y = 0; y < height; y++) {
        let row = "";
        for (let x = 0; x < width; x++) {
          const rgb = pixels[p++];
          row += rgb < 0 ? "." : bins.get(rgb & mask).code;
        }
        rows.push(row);
      }
      frames.push({ms, rows});
    }
    return {doc:{name:"imported-sprite", palette, frames}, quantized, translucent};
  }

  function slice(image, {width, height, gap=0, margin=0, ms=100, skipEmpty=false} = {}) {
    const valid = (v,min,max) => Number.isInteger(v) && v >= min && v <= max;
    if (!valid(width,1,128) || !valid(height,1,128))
      throw Error("한 칸의 가로와 세로를 각각 1~128px 정수로 입력하세요.");
    if (!valid(gap,0,limit) || !valid(margin,0,limit))
      throw Error("간격과 여백은 0~4096px 정수로 입력하세요.");
    if (!valid(ms,20,5000) || ms % 10)
      throw Error("프레임 시간은 20~5000ms 사이에서 10ms 단위로 입력하세요.");
    const cols = (image.width - 2*margin + gap) / (width + gap);
    const rows = (image.height - 2*margin + gap) / (height + gap);
    if (!valid(cols,1,limit) || !valid(rows,1,limit))
      throw Error("시트 크기가 칸에 맞지 않아요. 한 칸의 크기와 칸 사이 간격, 바깥 여백을 확인하세요.");

    const tooMany = "프레임은 최대 128장까지 불러올 수 있어요.";
    if (!skipEmpty && cols*rows > 128) throw Error(tooMany);
    const pixels = new Int32Array(Math.min(cols*rows,128) * width * height);
    const src = image.data;
    let used = 0, translucent = false;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = margin + c*(width+gap), y0 = margin + r*(height+gap);
        let blank = true, p = used;
        for (let y = y0; y < y0+height; y++) {
          let i = 4 * (y*image.width + x0);
          for (let x = 0; x < width; x++, i+=4) {
            const alpha = src[i+3];
            if (alpha && alpha !== 255) translucent = true;
            if (alpha >= 128) {
              if (used === pixels.length) throw Error(tooMany);
              blank = false;
              pixels[p++] = (src[i]<<16) | (src[i+1]<<8) | src[i+2];
            } else if (p < pixels.length) pixels[p++] = -1;
          }
        }
        if (!skipEmpty || !blank) used = p;
      }
    }
    if (!used) throw Error("빈 칸을 건너뛰고 나면 남는 프레임이 없어요.");
    return encode(pixels.subarray(0,used), width, height, ms, translucent);
  }

  async function read(file) {
    if (!(file instanceof Blob) || !file.size) throw Error(invalid);
    if (file.size > 16 * 1024 * 1024) throw Error("PNG 파일은 16MB까지 열 수 있어요.");
    let raw;
    try { raw = await file.arrayBuffer(); }
    catch { throw Error("PNG를 읽지 못했어요. 파일을 다시 선택하세요."); }
    const {width,height} = inspect(new Uint8Array(raw));
    const canvas = document.createElement("canvas");
    let bitmap, image;
    try {
      bitmap = await createImageBitmap(file);
      if (bitmap.width !== width || bitmap.height !== height) throw Error(invalid);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", {willReadFrequently:true});
      ctx.drawImage(bitmap, 0, 0);
      image = ctx.getImageData(0,0,width,height);
    } catch {
      throw Error(invalid);
    } finally {
      bitmap?.close();
      canvas.width = canvas.height = 0;
    }
    return {
      width, height,
      draw(target) {
        target.width = width;
        target.height = height;
        target.getContext("2d").putImageData(image,0,0);
      },
      slice: options => slice(image, options)
    };
  }
  return {read};
})();
