import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

export interface MyTripRow {
  date: Date;
  car: string;
  plate: string;
  destination: string;
  distance: number;
}

export interface MyTripsPdfInput {
  rows: MyTripRow[];
  from: string;
  to: string;
  driver: string;
  generatedAt: Date;
}

const asset = (rel: string) => fileURLToPath(new URL(`../../assets/${rel}`, import.meta.url));

// Same palette and page frame as the mileage report, so the two PDFs read as one family.
const INK = '#101010';
const MUTED = '#6F7376';
const RED = '#E82828';
const HAIRLINE = '#E4E4E4';
const BAND = '#F5F5F5';

const PAGE = { w: 595.28, h: 841.89 };
const MARGIN = { x: 48, top: 48, bottom: 64 };
const CONTENT_W = PAGE.w - MARGIN.x * 2;
const ROW_H = 32;
const COLS = { date: 0, car: 82, destination: 214, distance: 400 };

const num = new Intl.NumberFormat('en-GB');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const day = (iso: string) => dayOf(new Date(`${iso}T00:00:00Z`));
const stamp = (d: Date) =>
  d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Harare' });

export function renderMyTripsPdf(input: MyTripsPdfInput): Promise<Buffer> {
  const { rows, from, to, driver, generatedAt } = input;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN.top, bottom: MARGIN.bottom, left: MARGIN.x, right: MARGIN.x },
    bufferPages: true,
    info: { Title: `Trips ${from} to ${to}`, Author: 'Dicomm McCann Fleet Logbook', Subject: `Trips by ${driver}` },
  });
  doc.registerFont('sans', asset('fonts/fira-sans-latin-400-normal.woff'));
  doc.registerFont('semi', asset('fonts/fira-sans-latin-600-normal.woff'));
  doc.registerFont('mono', asset('fonts/fira-code-latin-400-normal.woff'));

  const done = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = MARGIN.x;
  const right = left + CONTENT_W;
  const bottomLimit = PAGE.h - MARGIN.bottom;
  const totalDistance = rows.reduce((s, r) => s + r.distance, 0);
  const text = (s: string, x: number, y: number, o: PDFKit.Mixins.TextOptions & { font?: string; size?: number; color?: string }) => {
    doc.font(o.font ?? 'sans').fontSize(o.size ?? 9.5).fillColor(o.color ?? INK);
    doc.text(s, x, y, { lineBreak: false, ...o });
  };

  // --- Header ---
  doc.image(asset('dicomm-logo.png'), left, MARGIN.top - 4, { width: 128 });
  text(`Generated ${stamp(generatedAt)}`, left, MARGIN.top + 2, { width: CONTENT_W, align: 'right', size: 8.5, color: MUTED });
  text('My trips', left, 104, { font: 'semi', size: 24 });
  text(`${day(from)} to ${day(to)}`, left, 136, { size: 11 });
  text(driver, left, 152, { size: 9, color: MUTED });
  doc.rect(left, 176, 36, 3).fill(RED);

  // --- Summary band ---
  const bandY = 196;
  doc.roundedRect(left, bandY, CONTENT_W, 56, 6).fill(BAND);
  const stats: [string, string][] = [
    ['Total distance', `${num.format(totalDistance)} km`],
    ['Trips', num.format(rows.length)],
    ['Cars used', num.format(new Set(rows.map((r) => r.plate)).size)],
  ];
  const cell = CONTENT_W / stats.length;
  stats.forEach(([label, value], i) => {
    const x = left + i * cell + 16;
    text(label, x, bandY + 11, { size: 8.5, color: MUTED });
    text(value, x, bandY + 26, { font: 'semi', size: 15 });
    if (i > 0) doc.moveTo(left + i * cell, bandY + 12).lineTo(left + i * cell, bandY + 44).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
  });

  // --- Table ---
  let y = bandY + 56 + 28;
  const tableHead = () => {
    const h = [
      ['Date', COLS.date, 76, 'left'],
      ['Car', COLS.car, 126, 'left'],
      ['Destination', COLS.destination, 180, 'left'],
      ['Distance', COLS.distance, CONTENT_W - COLS.distance, 'right'],
    ] as const;
    h.forEach(([label, x, w, align]) => text(label, left + x, y, { width: w, align, font: 'semi', size: 8.5, color: MUTED }));
    y += 16;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).strokeColor(INK).stroke();
    y += 1;
  };

  if (rows.length === 0) {
    text('You recorded no trips in this period.', left, y, { size: 11, color: MUTED });
  } else {
    tableHead();
    rows.forEach((r) => {
      if (y + ROW_H > bottomLimit - ROW_H) {
        doc.addPage();
        y = MARGIN.top;
        text(`My trips, ${day(from)} to ${day(to)}`, left, y, { size: 8.5, color: MUTED });
        y += 30;
        tableHead();
      }
      const top = y + 7;
      text(dayOf(r.date), left + COLS.date, top + 2, { width: 76, font: 'mono', size: 8.5 });
      text(r.car, left + COLS.car, top - 1, { width: 126, ellipsis: true, font: 'semi', size: 10 });
      text(r.plate, left + COLS.car, top + 12, { width: 126, ellipsis: true, font: 'mono', size: 7.5, color: MUTED });
      text(r.destination, left + COLS.destination, top + 2, { width: 180, ellipsis: true, size: 9.5 });
      text(`${num.format(r.distance)} km`, left + COLS.distance, top + 2, { width: CONTENT_W - COLS.distance, align: 'right', font: 'mono', size: 9 });
      y += ROW_H;
      doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    });
    y += 6;
    text('Total', left + COLS.car, y + 4, { font: 'semi', size: 10 });
    text(`${num.format(totalDistance)} km`, left + COLS.distance, y + 4, { width: CONTENT_W - COLS.distance, align: 'right', font: 'mono', size: 9 });
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).strokeColor(INK).stroke();
  }

  // --- Footer on every page ---
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.page.margins.bottom = 0;
    const fy = PAGE.h - 40;
    doc.moveTo(left, fy - 8).lineTo(right, fy - 8).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    text(`Dicomm McCann Fleet Logbook. Prepared for ${driver}.`, left, fy, { size: 8, color: MUTED });
    text(`Page ${i + 1} of ${range.count}`, left, fy, { width: CONTENT_W, align: 'right', size: 8, color: MUTED });
  }

  doc.end();
  return done;
}
