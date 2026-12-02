import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

export interface MileageRow {
  id: string;
  name: string;
  plate?: string;
  username?: string;
  isActive: boolean;
  trips: number;
  distance: number;
}

export interface MileagePdfInput {
  rows: MileageRow[];
  from: string;
  to: string;
  groupBy: 'driver' | 'car';
  generatedBy: string;
  generatedAt: Date;
}

const asset = (rel: string) => fileURLToPath(new URL(`../../assets/${rel}`, import.meta.url));

// Dicomm McCann palette, same tokens as the app.
const INK = '#101010';
const MUTED = '#6F7376';
const RED = '#E82828';
const HAIRLINE = '#E4E4E4';
const BAND = '#F5F5F5';

const PAGE = { w: 595.28, h: 841.89 };
const MARGIN = { x: 48, top: 48, bottom: 64 };
const CONTENT_W = PAGE.w - MARGIN.x * 2;
const ROW_H = 32;

// Column x offsets inside the content box.
const COLS = { rank: 0, name: 26, status: 222, trips: 290, distance: 336, share: 432 };

const num = new Intl.NumberFormat('en-GB');
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const stamp = (d: Date) =>
  d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Harare' });

export function renderMileagePdf(input: MileagePdfInput): Promise<Buffer> {
  const { rows, from, to, groupBy, generatedBy, generatedAt } = input;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN.top, bottom: MARGIN.bottom, left: MARGIN.x, right: MARGIN.x },
    bufferPages: true,
    info: { Title: `Mileage report ${from} to ${to}`, Author: 'Dicomm McCann Fleet Logbook', Subject: `Mileage by ${groupBy}` },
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
  const maxDistance = Math.max(0, ...rows.map((r) => r.distance));
  const totalTrips = rows.reduce((s, r) => s + r.trips, 0);
  const inactive = rows.filter((r) => !r.isActive).length;
  const noun = groupBy === 'car' ? 'Cars' : 'Drivers';
  const text = (s: string, x: number, y: number, o: PDFKit.Mixins.TextOptions & { font?: string; size?: number; color?: string }) => {
    doc.font(o.font ?? 'sans').fontSize(o.size ?? 9.5).fillColor(o.color ?? INK);
    doc.text(s, x, y, { lineBreak: false, ...o });
  };

  // --- Header ---
  doc.image(asset('dicomm-logo.png'), left, MARGIN.top - 4, { width: 128 });
  text(`Generated ${stamp(generatedAt)}`, left, MARGIN.top + 2, { width: CONTENT_W, align: 'right', size: 8.5, color: MUTED });
  text('Mileage report', left, 104, { font: 'semi', size: 24 });
  text(`${day(from)} to ${day(to)}`, left, 136, { size: 11, color: INK });
  text(`Grouped by ${groupBy}. Deactivated ${noun.toLowerCase()} are included and marked.`, left, 152, { size: 9, color: MUTED });
  doc.rect(left, 176, 36, 3).fill(RED);

  // --- Summary band ---
  const bandY = 196;
  doc.roundedRect(left, bandY, CONTENT_W, 56, 6).fill(BAND);
  const stats: [string, string][] = [
    ['Total distance', `${num.format(totalDistance)} km`],
    ['Trips', num.format(totalTrips)],
    [noun, num.format(rows.length)],
    ['Inactive', num.format(inactive)],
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
      ['#', COLS.rank, 22, 'left'],
      [groupBy === 'car' ? 'Car' : 'Driver', COLS.name, 190, 'left'],
      ['Status', COLS.status, 60, 'left'],
      ['Trips', COLS.trips, 40, 'right'],
      ['Distance', COLS.distance, 86, 'right'],
      ['Share', COLS.share, 67, 'left'],
    ] as const;
    h.forEach(([label, x, w, align]) => text(label, left + x, y, { width: w, align, font: 'semi', size: 8.5, color: MUTED }));
    y += 16;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).strokeColor(INK).stroke();
    y += 1;
  };

  if (rows.length === 0) {
    text('No trips were recorded in this period.', left, y, { size: 11, color: MUTED });
  } else {
    tableHead();
    rows.forEach((r, i) => {
      if (y + ROW_H > bottomLimit - ROW_H) {
        doc.addPage();
        y = MARGIN.top;
        text(`Mileage report, ${day(from)} to ${day(to)}`, left, y, { size: 8.5, color: MUTED });
        y += 30;
        tableHead();
      }
      const muted = r.isActive ? INK : MUTED;
      const top = y + 7;
      text(String(i + 1), left + COLS.rank, top + 1, { width: 22, size: 8.5, color: MUTED });
      text(r.name, left + COLS.name, top - 1, { width: 190, ellipsis: true, font: 'semi', size: 10, color: muted });
      text(r.plate ?? r.username ?? '', left + COLS.name, top + 12, { width: 190, ellipsis: true, font: 'mono', size: 7.5, color: MUTED });
      text(r.isActive ? 'Active' : 'Inactive', left + COLS.status, top + 2, { width: 60, size: 9, color: r.isActive ? INK : MUTED });
      text(num.format(r.trips), left + COLS.trips, top + 2, { width: 40, align: 'right', font: 'mono', size: 9, color: muted });
      text(`${num.format(r.distance)} km`, left + COLS.distance, top + 2, { width: 86, align: 'right', font: 'mono', size: 9, color: muted });
      const share = totalDistance > 0 ? r.distance / totalDistance : 0;
      const barY = top + 5;
      doc.roundedRect(left + COLS.share, barY, 40, 4, 2).fill('#EBEBEB');
      if (r.distance > 0) doc.roundedRect(left + COLS.share, barY, Math.max(3, 40 * (r.distance / maxDistance)), 4, 2).fill(i === 0 ? RED : MUTED);
      text(`${Math.round(share * 100)}%`, left + COLS.share + 44, top + 2, { width: 24, size: 8.5, color: MUTED });
      y += ROW_H;
      doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    });
    // Total row
    y += 6;
    text('Total', left + COLS.name, y + 4, { font: 'semi', size: 10 });
    text(num.format(totalTrips), left + COLS.trips, y + 4, { width: 40, align: 'right', font: 'mono', size: 9 });
    text(`${num.format(totalDistance)} km`, left + COLS.distance, y + 4, { width: 86, align: 'right', font: 'mono', size: 9 });
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).strokeColor(INK).stroke();
  }

  // --- Footer on every page ---
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.page.margins.bottom = 0;
    const fy = PAGE.h - 40;
    doc.moveTo(left, fy - 8).lineTo(right, fy - 8).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    text(`Dicomm McCann Fleet Logbook. Prepared by ${generatedBy}.`, left, fy, { size: 8, color: MUTED });
    text(`Page ${i + 1} of ${range.count}`, left, fy, { width: CONTENT_W, align: 'right', size: 8, color: MUTED });
  }

  doc.end();
  return done;
}
