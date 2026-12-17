import { signedUrl } from '../../shared/db';
import { arrowAngle, calibrationFromColumns, directionName, formatPosition } from '../../shared/geometry';
import { decodeImage } from '../../shared/media';
import type { Photo, Plan, Report, ShotPoint } from '../../shared/types';
import { formatDate, formatDateTime } from '../../shared/ui';
import { paginate, wrapLines } from './order';

// 報告書のPDF。1ページ（A4縦）に写真2枚。ページを canvas に描いてからPDFに貼る
// （日本語のフォントをPDFに入れなくても、端末のフォントで文字が出せるため）

export type ReportItem = { photo: Photo; point: ShotPoint; plan: Plan };

const W = 1240;
const H = 1754;
const MARGIN = 80;
const FONT = '"Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';

/** 署名付きURLの画像を取得して読む。canvas が汚れない（後でPDFにできる）よう、fetch して Blob から読む */
async function loadRemote(bucket: 'photos' | 'plans', path: string): Promise<ImageBitmap> {
  const response = await fetch(await signedUrl(bucket, path));
  if (!response.ok) throw new Error(`画像を取得できませんでした（${response.status}）`);
  return decodeImage(await response.blob());
}

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, length: number) {
  const a = ((angle - 90) * Math.PI) / 180;
  const ex = x + length * Math.cos(a);
  const ey = y + length * Math.sin(a);
  ctx.strokeStyle = '#e8251a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  for (const side of [2.6, -2.6]) {
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + 24 * Math.cos(a + side), ey + 24 * Math.sin(a + side));
  }
  ctx.stroke();
}

export async function buildReportPdf(
  report: Report,
  siteName: string,
  items: ReportItem[],
  onProgress?: (page: number, pages: number) => void,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pages = paginate(items);
  const planImages = new Map<string, ImageBitmap>();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PDFを作れませんでした（canvasが使えません）');
  const measure = (s: string) => ctx.measureText(s).width;

  try {
    for (const [pageIndex, page] of pages.entries()) {
      onProgress?.(pageIndex + 1, pages.length);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#111';
      let y = 90;

      if (pageIndex === 0) {
        ctx.font = `700 44px ${FONT}`;
        ctx.fillText(wrapLines(report.title, W - MARGIN * 2, measure, 1)[0], MARGIN, y);
        y += 22;
        ctx.fillRect(MARGIN, y, W - MARGIN * 2, 5);
        y += 44;
        ctx.font = `24px ${FONT}`;
        ctx.fillStyle = '#333';
        const meta = [
          `工事名: ${siteName}`,
          `作成日: ${formatDate(`${report.report_date}T12:00:00`)}`,
          `作成者: ${report.author || '—'}`,
          `写真 ${items.length}枚`,
        ].join('   ');
        ctx.fillText(wrapLines(meta, W - MARGIN * 2, measure, 1)[0], MARGIN, y);
        y += 40;
      }

      for (const [i, item] of page.entries()) {
        const { photo, point, plan } = item;
        const top = y;
        ctx.strokeStyle = '#ccd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(MARGIN, top);
        ctx.lineTo(W - MARGIN, top);
        ctx.stroke();
        ctx.fillStyle = '#111';
        ctx.font = `700 24px ${FONT}`;
        ctx.fillText(`No.${pageIndex * 2 + i + 1}`, MARGIN, top + 34);

        // 写真
        const image = await loadRemote('photos', photo.image_path);
        const bw = 600;
        const bh = 450;
        const s = Math.min(bw / image.width, bh / image.height);
        ctx.drawImage(image, MARGIN, top + 50, image.width * s, image.height * s);
        image.close();

        // 図面の切り抜きと、場所・向き
        let planImage = planImages.get(plan.id);
        if (!planImage) {
          planImage = await loadRemote('plans', plan.image_path);
          planImages.set(plan.id, planImage);
        }
        const cw = plan.width * 0.42;
        const ch = cw * 0.75;
        const x0 = Math.max(0, Math.min(plan.width - cw, point.x - cw / 2));
        const y0 = Math.max(0, Math.min(plan.height - ch, point.y - ch / 2));
        const px = 700;
        const pw = 460;
        const ph = 345;
        const sc = pw / cw;
        const kx = planImage.width / plan.width;
        const ky = planImage.height / plan.height;
        ctx.drawImage(planImage, x0 * kx, y0 * ky, cw * kx, ch * ky, px, top + 50, pw, ph);
        ctx.strokeStyle = '#ccd';
        ctx.strokeRect(px, top + 50, pw, ph);
        const mx = px + (point.x - x0) * sc;
        const my = top + 50 + (point.y - y0) * sc;
        if (photo.direction_deg !== null) drawArrow(ctx, mx, my, arrowAngle(photo.direction_deg, plan.north_deg), 70);
        ctx.fillStyle = '#e8251a';
        ctx.beginPath();
        ctx.arc(mx, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.stroke();

        const rows: [string, string][] = [
          ['図面', `${plan.floor} ${plan.name}`],
          ['撮影地点', point.name],
          ['座標', formatPosition(calibrationFromColumns(plan), point)],
          ['向き', directionName(photo.direction_deg)],
          ['撮影日時', formatDateTime(photo.taken_at)],
          ['撮影者', photo.photographer || '—'],
          ['ラベル', photo.label ?? '—'],
        ];
        ctx.font = `22px ${FONT}`;
        let ty = top + 50 + ph + 36;
        for (const [k, v] of rows) {
          ctx.fillStyle = '#666';
          ctx.fillText(k, px, ty);
          ctx.fillStyle = '#111';
          ctx.fillText(wrapLines(v, pw - 120, measure, 1)[0], px + 120, ty);
          ty += 30;
        }
        const ly = top + 50 + bh + 40;
        ctx.fillStyle = '#666';
        ctx.fillText('メモ', MARGIN, ly);
        ctx.fillStyle = '#111';
        wrapLines(photo.memo || '—', bw - 110, measure, 4).forEach((line, li) => ctx.fillText(line, MARGIN + 110, ly + li * 32));
        y = top + 790;
      }

      ctx.font = `20px ${FONT}`;
      ctx.fillStyle = '#888';
      ctx.fillText(`${pageIndex + 1} / ${pages.length}`, W - 140, H - 50);
      if (pageIndex > 0) doc.addPage();
      doc.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 210, 297);
    }
  } finally {
    planImages.forEach((image) => image.close());
  }
  return doc.output('blob');
}
