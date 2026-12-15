import { crc32, deflateSync } from 'node:zlib';

// Test images drawn in code, so the repository holds no binary files and no
// image package is needed. The JPEG encoder paints one flat colour per 8x8
// block, which needs only the first (DC) coefficient of each block.

const WIDTH = 960;
const HEIGHT = 640;

type Rgb = [number, number, number];

// Sky top, sky bottom, sun, ground.
const PALETTES: readonly [Rgb, Rgb, Rgb, Rgb][] = [
  [
    [38, 84, 150],
    [250, 196, 140],
    [255, 236, 170],
    [160, 110, 70],
  ],
  [
    [20, 40, 90],
    [220, 120, 110],
    [255, 210, 150],
    [60, 60, 90],
  ],
  [
    [90, 170, 220],
    [225, 240, 245],
    [255, 250, 210],
    [80, 140, 100],
  ],
  [
    [70, 50, 120],
    [240, 150, 160],
    [255, 225, 180],
    [90, 60, 90],
  ],
];

const blend = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/** A simple landscape: sky, sun and two hills. `seed` picks colours and shape. */
function colourAt(x: number, y: number, seed: number): Rgb {
  const [top, bottom, sun, ground] = PALETTES[seed % PALETTES.length];
  const u = x / WIDTH;
  const v = y / HEIGHT;
  const nearHill = 0.74 + 0.06 * Math.sin(u * 5 + seed);
  const farHill = 0.6 + 0.08 * Math.sin(u * 8 + seed * 2);
  if (v > nearHill) return ground;
  if (v > farHill) return blend(ground, bottom, 0.45);
  const sunX = 0.25 + 0.12 * (seed % 5);
  if (Math.hypot((u - sunX) * 1.5, v - 0.35) < 0.09) return sun;
  return blend(top, bottom, v / farHill);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

export function drawPng(seed: number): Buffer {
  const rows = Buffer.alloc(HEIGHT * (1 + WIDTH * 3));
  let at = 0;
  for (let y = 0; y < HEIGHT; y++) {
    rows[at++] = 0; // no filter on this row
    for (let x = 0; x < WIDTH; x++) {
      for (const channel of colourAt(x, y, seed)) rows[at++] = channel;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// How many DC codes there are of each length 1 to 16 (the standard table). The
// symbols are the size categories 0 to 11, in order.
const DC_CODE_COUNTS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_SYMBOLS = Array.from({ length: 12 }, (_, size) => size);

interface HuffmanCode {
  code: number;
  length: number;
}

function huffmanCodes(counts: readonly number[]): HuffmanCode[] {
  const codes: HuffmanCode[] = [];
  let code = 0;
  counts.forEach((count, index) => {
    for (let n = 0; n < count; n++) {
      codes.push({ code: code++, length: index + 1 });
    }
    code <<= 1;
  });
  return codes;
}

function jpegSegment(marker: number, data: readonly number[]): Buffer {
  const length = data.length + 2;
  return Buffer.from([0xff, marker, length >> 8, length & 0xff, ...data]);
}

export function drawJpeg(seed: number): Buffer {
  const dcCodes = huffmanCodes(DC_CODE_COUNTS);
  const scan: number[] = [];
  let current = 0;
  let bits = 0;
  const write = (value: number, length: number): void => {
    for (let bit = length - 1; bit >= 0; bit--) {
      current = (current << 1) | ((value >> bit) & 1);
      bits += 1;
      if (bits === 8) {
        scan.push(current);
        if (current === 0xff) scan.push(0); // byte stuffing
        current = 0;
        bits = 0;
      }
    }
  };

  const previous = [0, 0, 0];
  for (let y = 0; y < HEIGHT; y += 8) {
    for (let x = 0; x < WIDTH; x += 8) {
      const [r, g, b] = colourAt(x + 4, y + 4, seed);
      // The DC of a flat block is 8 x its value; the quantiser (8) cancels it.
      const components = [
        0.299 * r + 0.587 * g + 0.114 * b - 128,
        -0.168736 * r - 0.331264 * g + 0.5 * b,
        0.5 * r - 0.418688 * g - 0.081312 * b,
      ].map((value) => Math.max(-128, Math.min(127, Math.round(value))));
      components.forEach((dc, component) => {
        const diff = dc - previous[component];
        previous[component] = dc;
        const size = diff === 0 ? 0 : 32 - Math.clz32(Math.abs(diff));
        write(dcCodes[size].code, dcCodes[size].length);
        if (size > 0) write(diff > 0 ? diff : diff + 2 ** size - 1, size);
        write(0, 1); // end of block: the only AC symbol in the table below
      });
    }
  }
  while (bits !== 0) write(1, 1);

  const component = (id: number): number[] => [id, 0x11, 0];
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jpegSegment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    jpegSegment(0xdb, [0, ...Array.from({ length: 64 }, () => 8)]),
    jpegSegment(0xc0, [
      8,
      HEIGHT >> 8,
      HEIGHT & 0xff,
      WIDTH >> 8,
      WIDTH & 0xff,
      3,
      ...component(1),
      ...component(2),
      ...component(3),
    ]),
    jpegSegment(0xc4, [0x00, ...DC_CODE_COUNTS, ...DC_SYMBOLS]),
    jpegSegment(0xc4, [0x10, 1, ...Array.from({ length: 15 }, () => 0), 0]),
    jpegSegment(0xda, [3, 1, 0, 2, 0, 3, 0, 0, 63, 0]),
    Buffer.from(scan),
    Buffer.from([0xff, 0xd9]),
  ]);
}

/** A one-page PDF: the file an image upload must refuse. */
export function drawPdf(): Buffer {
  const text = 'BT /F1 24 Tf 72 720 Td (Not an image) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R ' +
      '/Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  body +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}
