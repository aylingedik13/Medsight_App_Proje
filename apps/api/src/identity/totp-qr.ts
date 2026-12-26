import { deflateSync } from 'node:zlib';

const ECC_M_DATA_CODEWORDS = [0, 16, 28, 44, 64, 86, 108, 124, 154, 182, 216];
const ECC_M_BLOCK_COUNT = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ECC_M_EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const ALIGNMENT = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

export function totpQrPngDataUrl(text: string): string {
  const png = encodeQrPng(text);
  return `data:image/png;base64,${png.toString('base64')}`;
}

export function encodeQrMatrix(text: string): boolean[][] {
  const data = Buffer.from(text, 'utf8');
  const version = chooseVersion(data.length);
  const codewords = addEcc(encodeData(data, version), version);
  const size = 21 + (version - 1) * 4;
  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const modules = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  drawFunctionPatterns(modules, reserved, version);
  drawCodewords(modules, reserved, codewords);
  const mask = chooseMask(modules, reserved, version);
  applyMask(modules, reserved, mask);
  drawFormat(modules, reserved, mask);
  if (version >= 7) drawVersion(modules, version);
  return modules;
}

function chooseVersion(byteLength: number): number {
  for (let version = 1; version <= 10; version += 1) {
    const capacity = (ECC_M_DATA_CODEWORDS[version] ?? 0) - 2;
    if (byteLength <= capacity) return version;
  }
  throw new Error('QR içeriği çok uzun');
}

function encodeData(data: Buffer, version: number): number[] {
  const capacityBits = (ECC_M_DATA_CODEWORDS[version] ?? 0) * 8;
  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, data.length, 8);
  for (const byte of data) pushBits(bits, byte, 8);
  const terminator = Math.min(4, capacityBits - bits.length);
  pushBits(bits, 0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);
  const pad = [0xec, 0x11];
  let padIndex = 0;
  while (bits.length < capacityBits) {
    pushBits(bits, pad[padIndex % 2] ?? 0xec, 8);
    padIndex += 1;
  }
  const codewords: number[] = [];
  for (let index = 0; index < bits.length; index += 8) {
    let value = 0;
    for (let offset = 0; offset < 8; offset += 1) {
      value = (value << 1) | (bits[index + offset] ?? 0);
    }
    codewords.push(value);
  }
  return codewords;
}

function addEcc(data: number[], version: number): number[] {
  const blockCount = ECC_M_BLOCK_COUNT[version] ?? 1;
  const ecPerBlock = ECC_M_EC_PER_BLOCK[version] ?? 10;
  const shortBlock = Math.floor(data.length / blockCount);
  const longBlocks = data.length % blockCount;
  const blocks: number[][] = [];
  const eccBlocks: number[][] = [];
  let offset = 0;
  for (let index = 0; index < blockCount; index += 1) {
    const size = shortBlock + (index >= blockCount - longBlocks ? 1 : 0);
    const block = data.slice(offset, offset + size);
    offset += size;
    blocks.push(block);
    eccBlocks.push(reedSolomon(block, ecPerBlock));
  }
  const interleaved: number[] = [];
  const maxData = Math.max(...blocks.map((block) => block.length));
  for (let index = 0; index < maxData; index += 1) {
    for (const block of blocks) {
      if (index < block.length) interleaved.push(block[index] ?? 0);
    }
  }
  for (let index = 0; index < ecPerBlock; index += 1) {
    for (const block of eccBlocks) interleaved.push(block[index] ?? 0);
  }
  return interleaved;
}

function reedSolomon(data: number[], ecCount: number): number[] {
  const generator = rsGenerator(ecCount);
  const result = Array<number>(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result[0] ?? 0);
    result.shift();
    result.push(0);
    for (let index = 0; index < ecCount; index += 1) {
      result[index] = (result[index] ?? 0) ^ gfMul(generator[index] ?? 0, factor);
    }
  }
  return result;
}

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let index = 0; index < degree; index += 1) {
    poly = polyMul(poly, [1, gfPow(index)]);
  }
  return poly.slice(1);
}

function polyMul(left: number[], right: number[]): number[] {
  const result = Array<number>(left.length + right.length - 1).fill(0);
  for (let i = 0; i < left.length; i += 1) {
    for (let j = 0; j < right.length; j += 1) {
      result[i + j] = (result[i + j] ?? 0) ^ gfMul(left[i] ?? 0, right[j] ?? 0);
    }
  }
  return result;
}

const GF_EXP = Array<number>(512).fill(0);
const GF_LOG = Array<number>(256).fill(0);
{
  let value = 1;
  for (let index = 0; index < 255; index += 1) {
    GF_EXP[index] = value;
    GF_LOG[value] = index;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let index = 255; index < 512; index += 1) {
    GF_EXP[index] = GF_EXP[index - 255] ?? 0;
  }
}

function gfMul(left: number, right: number): number {
  if (left === 0 || right === 0) return 0;
  return GF_EXP[(GF_LOG[left] ?? 0) + (GF_LOG[right] ?? 0)] ?? 0;
}

function gfPow(power: number): number {
  return GF_EXP[power] ?? 0;
}

function drawFunctionPatterns(modules: boolean[][], reserved: boolean[][], version: number) {
  const size = modules.length;
  drawFinder(modules, reserved, 0, 0);
  drawFinder(modules, reserved, size - 7, 0);
  drawFinder(modules, reserved, 0, size - 7);
  for (let index = 8; index < size - 8; index += 1) {
    setModule(modules, reserved, index, 6, index % 2 === 0);
    setModule(modules, reserved, 6, index, index % 2 === 0);
  }
  const positions = ALIGNMENT[version] ?? [];
  for (const row of positions) {
    for (const col of positions) {
      if (reserved[row]?.[col]) continue;
      drawAlignment(modules, reserved, row, col);
    }
  }
  setModule(modules, reserved, 8, size - 8, true);
  reserveFormat(reserved);
  if (version >= 7) reserveVersion(reserved);
}

function drawFinder(modules: boolean[][], reserved: boolean[][], left: number, top: number) {
  for (let row = -1; row <= 7; row += 1) {
    for (let col = -1; col <= 7; col += 1) {
      const y = top + row;
      const x = left + col;
      if (y < 0 || x < 0 || y >= modules.length || x >= modules.length) continue;
      const dark = row >= 0 && row <= 6 && col >= 0 && col <= 6 && (row === 0 || row === 6 || col === 0 || col === 6 || (row >= 2 && row <= 4 && col >= 2 && col <= 4));
      setModule(modules, reserved, x, y, dark);
    }
  }
}

function drawAlignment(modules: boolean[][], reserved: boolean[][], centerY: number, centerX: number) {
  for (let row = -2; row <= 2; row += 1) {
    for (let col = -2; col <= 2; col += 1) {
      const dark = Math.max(Math.abs(row), Math.abs(col)) !== 1;
      setModule(modules, reserved, centerX + col, centerY + row, dark);
    }
  }
}

function reserveFormat(reserved: boolean[][]) {
  const size = reserved.length;
  for (let index = 0; index < 9; index += 1) {
    mark(reserved, index, 8);
    mark(reserved, 8, index);
  }
  for (let index = 0; index < 8; index += 1) {
    mark(reserved, size - 1 - index, 8);
    mark(reserved, 8, size - 1 - index);
  }
}

function reserveVersion(reserved: boolean[][]) {
  const size = reserved.length;
  for (let index = 0; index < 6; index += 1) {
    for (let offset = 0; offset < 3; offset += 1) {
      mark(reserved, index, size - 11 + offset);
      mark(reserved, size - 11 + offset, index);
    }
  }
}

function drawCodewords(modules: boolean[][], reserved: boolean[][], codewords: number[]) {
  const size = modules.length;
  const bits: number[] = [];
  for (const byte of codewords) {
    for (let shift = 7; shift >= 0; shift -= 1) bits.push((byte >>> shift) & 1);
  }
  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (reserved[y]?.[x]) continue;
        const dark = (bits[bitIndex] ?? 0) === 1;
        bitIndex += 1;
        if (modules[y]) modules[y][x] = dark;
      }
    }
    upward = !upward;
  }
}

function chooseMask(modules: boolean[][], reserved: boolean[][], version: number): number {
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask += 1) {
    const copy = modules.map((row) => [...row]);
    applyMask(copy, reserved, mask);
    drawFormat(copy, reserved, mask);
    if (version >= 7) drawVersion(copy, version);
    const score = penalty(copy);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
    }
  }
  return bestMask;
}

function applyMask(modules: boolean[][], reserved: boolean[][], mask: number) {
  for (let y = 0; y < modules.length; y += 1) {
    for (let x = 0; x < modules.length; x += 1) {
      if (reserved[y]?.[x]) continue;
      const row = modules[y];
      if (maskBit(mask, x, y) && row) row[x] = !row[x];
    }
  }
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function drawFormat(modules: boolean[][], reserved: boolean[][], mask: number) {
  const bits = formatBits(mask);
  const size = modules.length;
  for (let index = 0; index < 15; index += 1) {
    const dark = ((bits >>> index) & 1) === 1;
    if (index < 6) setModule(modules, reserved, 8, index, dark);
    else if (index === 6) setModule(modules, reserved, 8, 7, dark);
    else if (index === 7) setModule(modules, reserved, 8, 8, dark);
    else if (index === 8) setModule(modules, reserved, 7, 8, dark);
    else setModule(modules, reserved, 14 - index, 8, dark);
    if (index < 8) setModule(modules, reserved, size - 1 - index, 8, dark);
    else setModule(modules, reserved, 8, size - 15 + index, dark);
  }
  setModule(modules, reserved, 8, size - 8, true);
}

function formatBits(mask: number): number {
  const data = (0b00 << 3) | mask;
  let bits = data << 10;
  for (let index = 14; index >= 10; index -= 1) {
    if (((bits >>> index) & 1) === 1) bits ^= 0b10100110111 << (index - 10);
  }
  return ((data << 10) | bits) ^ 0b101010000010010;
}

function drawVersion(modules: boolean[][], version: number) {
  let bits = version << 12;
  for (let index = 17; index >= 12; index -= 1) {
    if (((bits >>> index) & 1) === 1) bits ^= 0b1111100100101 << (index - 12);
  }
  const value = (version << 12) | bits;
  const size = modules.length;
  for (let index = 0; index < 18; index += 1) {
    const dark = ((value >>> index) & 1) === 1;
    const row = Math.floor(index / 3);
    const col = size - 11 + (index % 3);
    if (modules[row]) modules[row][col] = dark;
    if (modules[col]) modules[col][row] = dark;
  }
}

function penalty(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  for (let y = 0; y < size; y += 1) {
    score += linePenalty(modules[y] ?? []);
    score += linePenalty(modules.map((row) => row[y] ?? false));
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const dark = modules[y]?.[x];
      if (dark === modules[y]?.[x + 1] && dark === modules[y + 1]?.[x] && dark === modules[y + 1]?.[x + 1]) {
        score += 3;
      }
    }
  }
  const pattern = [true, false, true, true, true, false, true, false, false, false, false];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x <= size - 11; x += 1) {
      if (matches(modules[y] ?? [], x, pattern) || matches(modules.map((row) => row[y] ?? false), x, pattern)) {
        score += 40;
      }
    }
  }
  let dark = 0;
  for (const row of modules) {
    for (const cell of row) if (cell) dark += 1;
  }
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

function linePenalty(line: boolean[]): number {
  let score = 0;
  let run = 1;
  for (let index = 1; index <= line.length; index += 1) {
    if (index < line.length && line[index] === line[index - 1]) {
      run += 1;
    } else {
      if (run >= 5) score += 3 + (run - 5);
      run = 1;
    }
  }
  return score;
}

function matches(line: boolean[], start: number, pattern: boolean[]): boolean {
  return pattern.every((value, index) => line[start + index] === value);
}

function encodeQrPng(text: string): Buffer {
  const matrix = encodeQrMatrix(text);
  const scale = 6;
  const quiet = 4;
  const size = (matrix.length + quiet * 2) * scale;
  const raw = Buffer.alloc((size + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const moduleX = Math.floor(x / scale) - quiet;
      const moduleY = Math.floor(y / scale) - quiet;
      const dark =
        moduleX >= 0 &&
        moduleY >= 0 &&
        moduleX < matrix.length &&
        moduleY < matrix.length &&
        Boolean(matrix[moduleY]?.[moduleX]);
      raw[y * (size + 1) + 1 + x] = dark ? 0 : 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pushBits(bits: number[], value: number, length: number) {
  for (let shift = length - 1; shift >= 0; shift -= 1) {
    bits.push((value >>> shift) & 1);
  }
}

function setModule(modules: boolean[][], reserved: boolean[][], x: number, y: number, dark: boolean) {
  if (modules[y]) modules[y][x] = dark;
  mark(reserved, x, y);
}

function mark(reserved: boolean[][], x: number, y: number) {
  if (reserved[y]) reserved[y][x] = true;
}
