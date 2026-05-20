// Minimal QR Code generator (byte mode, ECC level L, versions 1-10)
// Based on the QR Code specification (ISO/IEC 18004:2006)
// Sufficient for short URLs (up to ~150 chars at version 10).

const ECC_L_BLOCKS = [
  null,
  [1, 19], [1, 34], [1, 55], [1, 80], [1, 108],
  [2, 68], [2, 78], [2, 97], [2, 116], [2, 68, 2, 69]
];

const ALIGNMENT_PATTERN_POSITIONS = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
];

const VERSION_CAPACITY_BYTES_L = [0, 17, 32, 53, 78, 106, 134, 154, 192, 230, 271];

function getSizeForVersion(v) { return v * 4 + 17; }

function chooseVersion(textLen) {
  for (let v = 1; v <= 10; v++) {
    const cap = VERSION_CAPACITY_BYTES_L[v];
    const headerOverhead = (v <= 9 ? 8 + 4 : 16 + 4);
    if (textLen + Math.ceil(headerOverhead / 8) <= cap) return v;
  }
  throw new Error('Metin çok uzun (max ~150 karakter)');
}

// Reed-Solomon error correction
function rsGenerator(degree) {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 2);
  }
  return result;
}

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xFF;
}

function rsRemainder(data, generator) {
  const result = new Uint8Array(generator.length);
  for (const b of data) {
    const factor = b ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let i = 0; i < result.length; i++) result[i] ^= gfMul(generator[i], factor);
  }
  return result;
}

function encodeText(text) {
  const utf8 = [...Buffer.from(text, 'utf8')];
  const version = chooseVersion(utf8.length);
  const size = getSizeForVersion(version);
  const lengthBits = version <= 9 ? 8 : 16;

  const bits = [];
  // Mode: byte = 0100
  for (let i = 3; i >= 0; i--) bits.push((0b0100 >> i) & 1);
  // Length
  for (let i = lengthBits - 1; i >= 0; i--) bits.push((utf8.length >> i) & 1);
  // Data
  for (const b of utf8) for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);

  // Terminator + padding to byte boundary
  const capBits = VERSION_CAPACITY_BYTES_L[version] * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataBytes.push(b);
  }
  const padBytes = [0xEC, 0x11];
  let padIdx = 0;
  while (dataBytes.length < VERSION_CAPACITY_BYTES_L[version]) {
    dataBytes.push(padBytes[padIdx % 2]); padIdx++;
  }

  // ECC
  const blocks = ECC_L_BLOCKS[version];
  const eccPerBlock = totalCodewords(version) / numBlocks(blocks) - dataBytes.length / numBlocks(blocks);
  const allBlocks = splitBlocks(dataBytes, blocks);
  const eccBlocks = allBlocks.map(b => rsRemainder(b, rsGenerator(Math.floor(eccPerBlock))));

  // Interleave
  const finalBytes = [];
  const maxDataLen = Math.max(...allBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) for (const b of allBlocks) if (i < b.length) finalBytes.push(b[i]);
  const maxEccLen = eccBlocks[0].length;
  for (let i = 0; i < maxEccLen; i++) for (const b of eccBlocks) finalBytes.push(b[i]);

  // Build module matrix
  const modules = Array.from({ length: size }, () => new Int8Array(size));
  const reserved = Array.from({ length: size }, () => new Int8Array(size));

  // Finder patterns at 3 corners
  for (const [r, c] of [[0, 0], [0, size - 7], [size - 7, 0]]) drawFinder(modules, reserved, r, c, size);
  // Separators handled via reserved when placing finders
  // Alignment patterns
  const apos = ALIGNMENT_PATTERN_POSITIONS[version] || [];
  for (const r of apos) for (const c of apos) {
    if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
    drawAlignment(modules, reserved, r, c);
  }
  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    modules[6][i] = (i % 2 === 0) ? 1 : 0; reserved[6][i] = 1;
    modules[i][6] = (i % 2 === 0) ? 1 : 0; reserved[i][6] = 1;
  }
  // Dark module
  modules[size - 8][8] = 1; reserved[size - 8][8] = 1;
  // Reserve format info
  for (let i = 0; i < 9; i++) { reserved[8][i] = 1; reserved[i][8] = 1; }
  for (let i = 0; i < 8; i++) { reserved[8][size - 1 - i] = 1; reserved[size - 1 - i][8] = 1; }

  // Place data bits zigzag from bottom right
  let bitIdx = 0;
  const totalDataBits = finalBytes.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!reserved[y][x] && bitIdx < totalDataBits) {
          const byte = finalBytes[bitIdx >>> 3];
          const bit = (byte >>> (7 - (bitIdx & 7))) & 1;
          modules[y][x] = bit;
          bitIdx++;
        }
      }
    }
  }

  // Apply best mask (try all 8, pick lowest penalty)
  let bestMask = 0, bestPenalty = Infinity, bestModules = modules;
  for (let mask = 0; mask < 8; mask++) {
    const m = modules.map(row => Int8Array.from(row));
    applyMask(m, reserved, mask);
    drawFormatBits(m, mask, size);
    const p = penalty(m, size);
    if (p < bestPenalty) { bestPenalty = p; bestMask = mask; bestModules = m; }
  }

  return { size, modules: bestModules, version };
}

function numBlocks(blocks) {
  let n = 0;
  for (let i = 0; i < blocks.length; i += 2) n += blocks[i];
  return n;
}

function totalCodewords(v) {
  // From spec table (low EC)
  const t = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  return t[v];
}

function splitBlocks(data, blocks) {
  const result = [];
  let offset = 0;
  for (let i = 0; i < blocks.length; i += 2) {
    const count = blocks[i], size = blocks[i + 1];
    for (let j = 0; j < count; j++) {
      result.push(data.slice(offset, offset + size));
      offset += size;
    }
  }
  return result;
}

function drawFinder(modules, reserved, row, col, size) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r, cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const onEdge = (r === 0 || r === 6 || c === 0 || c === 6);
      const inCore = (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      const inside = (r >= 0 && r <= 6 && c >= 0 && c <= 6);
      modules[rr][cc] = (inside && (onEdge || inCore)) ? 1 : 0;
      reserved[rr][cc] = 1;
    }
  }
}

function drawAlignment(modules, reserved, row, col) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const onEdge = (Math.abs(r) === 2 || Math.abs(c) === 2);
      const center = (r === 0 && c === 0);
      modules[row + r][col + c] = (onEdge || center) ? 1 : 0;
      reserved[row + r][col + c] = 1;
    }
  }
}

function applyMask(modules, reserved, mask) {
  for (let y = 0; y < modules.length; y++) {
    for (let x = 0; x < modules.length; x++) {
      if (reserved[y][x]) continue;
      let invert = false;
      switch (mask) {
        case 0: invert = (x + y) % 2 === 0; break;
        case 1: invert = y % 2 === 0; break;
        case 2: invert = x % 3 === 0; break;
        case 3: invert = (x + y) % 3 === 0; break;
        case 4: invert = (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; break;
        case 5: invert = ((x * y) % 2 + (x * y) % 3) === 0; break;
        case 6: invert = (((x * y) % 2 + (x * y) % 3) % 2) === 0; break;
        case 7: invert = (((x + y) % 2 + (x * y) % 3) % 2) === 0; break;
      }
      if (invert) modules[y][x] ^= 1;
    }
  }
}

// Format info BCH bits for EC level L (01) + mask + xor with mask pattern
const FORMAT_MASK = 0x5412;
function bchFormatInfo(data) {
  let d = data << 10;
  for (let i = 4; i >= 0; i--) {
    if ((d >> (i + 10)) & 1) d ^= 0x537 << i;
  }
  return ((data << 10) | (d & 0x3FF)) ^ FORMAT_MASK;
}

function drawFormatBits(modules, mask, size) {
  const data = (0b01 << 3) | mask;
  const bits = bchFormatInfo(data);
  // Around top-left finder
  for (let i = 0; i < 6; i++) modules[8][i] = (bits >> i) & 1;
  modules[8][7] = (bits >> 6) & 1;
  modules[8][8] = (bits >> 7) & 1;
  modules[7][8] = (bits >> 8) & 1;
  for (let i = 9; i < 15; i++) modules[14 - i][8] = (bits >> i) & 1;
  // Around top-right + bottom-left
  for (let i = 0; i < 8; i++) modules[size - 1 - i][8] = (bits >> i) & 1;
  for (let i = 8; i < 15; i++) modules[8][size - 15 + i] = (bits >> i) & 1;
  modules[size - 8][8] = 1;
}

function penalty(modules, size) {
  let p = 0;
  // Rule 1: runs of 5+ in a row/column
  for (let i = 0; i < size; i++) {
    let runRow = 1, runCol = 1;
    for (let j = 1; j < size; j++) {
      if (modules[i][j] === modules[i][j - 1]) { runRow++; if (runRow === 5) p += 3; else if (runRow > 5) p++; }
      else runRow = 1;
      if (modules[j][i] === modules[j - 1][i]) { runCol++; if (runCol === 5) p += 3; else if (runCol > 5) p++; }
      else runCol = 1;
    }
  }
  // Rule 2: 2x2 blocks
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x];
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) p += 3;
    }
  }
  // Rule 4: dark module ratio
  let dark = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (modules[y][x]) dark++;
  const ratio = dark / (size * size);
  p += Math.floor(Math.abs(ratio - 0.5) * 20) * 10;
  return p;
}

function toSVG(text, scale = 6, margin = 4) {
  const { size, modules } = encodeText(text);
  const dim = (size + margin * 2) * scale;
  let rects = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) {
        rects += `<rect x="${(x + margin) * scale}" y="${(y + margin) * scale}" width="${scale}" height="${scale}"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
}

module.exports = { toSVG, encodeText };
