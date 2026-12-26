import html2canvas from 'html2canvas';
import type { UnifiedInvoiceData } from '../components/UnifiedInvoice';
import type { ReceiptData } from '../components/ReservationReceipt';

export interface WhatsAppShareResult {
  success: boolean;
  cancelled?: boolean;
  method?: 'web-share' | 'whatsapp-link';
  pdfBlob?: Blob;
  fileName?: string;
  waUrl?: string;
  popupBlocked?: boolean;
  error?: string;
}

/**
 * Formats a guest phone number into digits-only international format for wa.me.
 * Prepends India country code (91) for 10-digit numbers.
 */
export function formatWhatsAppPhone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  let cleaned = rawPhone.replace(/[\s\-\(\)]/g, '');
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }
  cleaned = cleaned.replace(/\D/g, '');
  if (cleaned.length === 10) {
    cleaned = '91' + cleaned;
  }
  if (cleaned.length < 10 || cleaned.length > 15) {
    return null;
  }
  return cleaned;
}

/**
 * Checks whether the current browser is a mobile device with Web Share API file support.
 */
export function canUseMobileFileShare(): boolean {
  if (typeof navigator === 'undefined') return false;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!isMobile || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const testFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'invoice.pdf', {
      type: 'application/pdf',
    });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

/**
 * Opens a placeholder tab synchronously during a user click so browsers
 * on HTTPS production do not block the subsequent WhatsApp navigation
 * after async PDF generation.
 */
export function openWhatsAppPlaceholder(): Window | null {
  if (typeof window === 'undefined' || canUseMobileFileShare()) {
    return null;
  }
  const win = window.open('', '_blank');
  if (win) {
    try {
      win.document.title = 'Opening WhatsApp...';
      win.document.body.innerHTML =
        '<div style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#1e3a5f;">' +
        '<p>Preparing invoice PDF and opening WhatsApp chat...</p></div>';
    } catch {
      // Ignore cross-origin / restricted document errors
    }
  }
  return win;
}

/**
 * Explicitly triggers a browser download for a Blob when the user chooses to download.
 */
export function downloadBlobFile(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 8000);
}

/**
 * Converts an HTMLCanvasElement into a single-page PDF Blob (application/pdf)
 * embedding the rendered canvas as a high-quality JPEG image without external dependencies.
 */
function canvasToPdfBlob(canvas: HTMLCanvasElement): Blob {
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = jpegDataUrl.split(',')[1];
  const binary = atob(base64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    jpegBytes[i] = binary.charCodeAt(i);
  }

  // Fit to standard A4 width (595.28 pt) with proportional height
  const pageWidth = 595.28;
  const pageHeight = Number(((canvas.height / canvas.width) * pageWidth).toFixed(2));
  const imgWidth = canvas.width;
  const imgHeight = canvas.height;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLength = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1: Catalog
  offsets.push(byteLength);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(byteLength);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(byteLength);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject (JPEG)
  offsets.push(byteLength);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream
  const contentStream = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(byteLength);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-reference table
  const xrefOffset = byteLength;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '--';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildInvoiceWhatsAppMessage(data: UnifiedInvoiceData, invoiceNo: string): string {
  const guest = data.guestName || 'Guest';
  const branch = data.location || 'Ooty';
  const total = Number(data.totalTariff || 0).toLocaleString('en-IN');
  const advance = Number(data.advance || 0).toLocaleString('en-IN');
  const balance = Math.max(0, Number(data.balanceDue ?? (Number(data.totalTariff || 0) - Number(data.advance || 0)))).toLocaleString('en-IN');
  const rooms = data.rooms && data.rooms.length > 0
    ? data.rooms.map((r) => `${r.count} x ${r.type}`).join(', ')
    : `${data.numRooms || 1} x ${data.roomType || 'Standard Room'}`;

  return [
    `Hello ${guest},`,
    ``,
    `Greetings from DrizzleDrop Inn (${branch})!`,
    `Please find your invoice details below:`,
    ``,
    `Invoice No: ${invoiceNo}`,
    `Check-in: ${formatDisplayDate(data.checkIn)}`,
    `Check-out: ${formatDisplayDate(data.checkOut)}`,
    `Rooms: ${rooms}`,
    `Total Tariff: Rs.${total}/-`,
    `Advance Paid: Rs.${advance}/-`,
    `Balance Due: Rs.${balance}/-`,
    ``,
    `We are sharing your invoice PDF (${invoiceNo}-DrizzleDrop-Invoice.pdf) with this message.`,
  ].join('\n');
}

function buildReceiptWhatsAppMessage(data: ReceiptData, receiptNo: string): string {
  const guest = data.guestName || 'Guest';
  const branch = data.location || 'Ooty';
  const total = Number(data.totalTariff || 0).toLocaleString('en-IN');
  const advance = Number(data.advance || 0).toLocaleString('en-IN');
  const balance = Math.max(0, Number(data.balanceDue ?? (Number(data.totalTariff || 0) - Number(data.advance || 0)))).toLocaleString('en-IN');

  return [
    `Hello ${guest},`,
    ``,
    `Greetings from DrizzleDrop Inn (${branch})!`,
    `Here are your reservation receipt details:`,
    ``,
    `Receipt No: ${receiptNo}`,
    `Check-in: ${formatDisplayDate(data.checkIn)}`,
    `Check-out: ${formatDisplayDate(data.checkOut)}`,
    `Total Tariff: Rs.${total}/-`,
    `Advance Paid: Rs.${advance}/-`,
    `Balance Due: Rs.${balance}/-`,
    ``,
    `We are sharing your receipt PDF (${receiptNo}-DrizzleDrop-Receipt.pdf) with this message.`,
  ].join('\n');
}

async function renderInvoiceCanvas(data: UnifiedInvoiceData): Promise<HTMLCanvasElement> {
  const container = document.createElement('div');
  container.style.cssText = `
    position: fixed;
    top: -9999px;
    left: -9999px;
    width: 780px;
    background: #fff;
    z-index: -1;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11px;
    color: #000;
  `;
  document.body.appendChild(container);

  const { default: React } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { default: UnifiedInvoice } = await import('../components/UnifiedInvoice');

  const root = createRoot(container);

  // Wait for React to render + allow time for QR code image to load
  await new Promise<void>((resolve) => {
    root.render(React.createElement(UnifiedInvoice, { data }));
    setTimeout(resolve, 1400);
  });

  try {
    return await html2canvas(container, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
    });
  } finally {
    root.unmount();
    document.body.removeChild(container);
  }
}

async function renderReceiptCanvas(data: ReceiptData): Promise<HTMLCanvasElement> {
  const container = document.createElement('div');
  container.style.cssText = `
    position: fixed;
    top: -9999px;
    left: -9999px;
    width: 780px;
    background: #fff;
    z-index: -1;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11px;
    color: #000;
  `;
  document.body.appendChild(container);

  const { default: React } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { default: ReservationReceipt } = await import('../components/ReservationReceipt');

  const root = createRoot(container);

  await new Promise<void>((resolve) => {
    root.render(React.createElement(ReservationReceipt, { data }));
    setTimeout(resolve, 1400);
  });

  try {
    return await html2canvas(container, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
    });
  } finally {
    root.unmount();
    document.body.removeChild(container);
  }
}

/**
 * Renders the UnifiedInvoice component and captures it as a high-resolution PNG Blob.
 */
export async function captureInvoiceAsBlob(data: UnifiedInvoiceData): Promise<Blob | null> {
  const canvas = await renderInvoiceCanvas(data);
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0);
  });
}

/**
 * Renders the UnifiedInvoice component and captures it as a PDF Blob (application/pdf).
 */
export async function captureInvoiceAsPdfBlob(data: UnifiedInvoiceData): Promise<Blob | null> {
  const canvas = await renderInvoiceCanvas(data);
  return canvasToPdfBlob(canvas);
}

/**
 * Renders the ReservationReceipt component and captures it as a high-resolution PNG Blob.
 */
export async function captureReceiptAsBlob(data: ReceiptData): Promise<Blob | null> {
  const canvas = await renderReceiptCanvas(data);
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0);
  });
}

/**
 * Renders the ReservationReceipt component and captures it as a PDF Blob (application/pdf).
 */
export async function captureReceiptAsPdfBlob(data: ReceiptData): Promise<Blob | null> {
  const canvas = await renderReceiptCanvas(data);
  return canvasToPdfBlob(canvas);
}

async function shareOrOpenWhatsApp(
  pdfBlob: Blob,
  fileName: string,
  phone: string,
  message: string,
  title: string,
  preOpenedWindow?: Window | null,
): Promise<WhatsAppShareResult> {
  const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  // 1. On supported mobile browsers, use Web Share API to share the PDF file directly
  if (canUseMobileFileShare()) {
    try {
      const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
      await navigator.share({
        title,
        text: message,
        files: [pdfFile],
      });
      if (preOpenedWindow && !preOpenedWindow.closed) {
        preOpenedWindow.close();
      }
      return {
        success: true,
        method: 'web-share',
        pdfBlob,
        fileName,
        waUrl,
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        if (preOpenedWindow && !preOpenedWindow.closed) {
          preOpenedWindow.close();
        }
        return {
          success: false,
          cancelled: true,
          pdfBlob,
          fileName,
          waUrl,
        };
      }
      // If Web Share fails (e.g. user activation expired), fall through to WhatsApp link fallback
    }
  }

  // 2. Desktop / Fallback: auto-download the PDF and navigate the pre-opened tab to wa.me
  downloadBlobFile(pdfBlob, fileName);

  let popupBlocked = false;
  if (preOpenedWindow && !preOpenedWindow.closed) {
    preOpenedWindow.location.href = waUrl;
  } else {
    const opened = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      popupBlocked = true;
    }
  }

  return {
    success: true,
    method: 'whatsapp-link',
    pdfBlob,
    fileName,
    waUrl,
    popupBlocked,
  };
}

/**
 * Generates the invoice PDF, prepares the WhatsApp message, and shares via
 * Web Share API (on supported mobile devices) or opens the customer's WhatsApp chat
 * without triggering an unexpected automatic download.
 */
export async function sendInvoiceViaWhatsApp(
  data: UnifiedInvoiceData,
  invoiceNo: string,
  rawPhone: string,
  preOpenedWindow?: Window | null,
): Promise<WhatsAppShareResult> {
  const phone = formatWhatsAppPhone(rawPhone);
  if (!phone) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: 'Valid customer phone number is required' };
  }

  let pdfBlob: Blob | null = null;
  try {
    pdfBlob = await captureInvoiceAsPdfBlob(data);
  } catch (err: any) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: err?.message || 'Failed to generate invoice PDF' };
  }

  if (!pdfBlob) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: 'Failed to generate invoice PDF' };
  }

  const fileName = `${invoiceNo}-DrizzleDrop-Invoice.pdf`;
  const message = buildInvoiceWhatsAppMessage(data, invoiceNo);
  return shareOrOpenWhatsApp(pdfBlob, fileName, phone, message, `Invoice ${invoiceNo}`, preOpenedWindow);
}

/**
 * Generates the receipt PDF, prepares the WhatsApp message, and shares via
 * Web Share API (on supported mobile devices) or opens the customer's WhatsApp chat
 * without triggering an unexpected automatic download.
 */
export async function sendReceiptViaWhatsApp(
  data: ReceiptData,
  receiptNo: string,
  rawPhone: string,
  preOpenedWindow?: Window | null,
): Promise<WhatsAppShareResult> {
  const phone = formatWhatsAppPhone(rawPhone);
  if (!phone) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: 'Valid customer phone number is required' };
  }

  let pdfBlob: Blob | null = null;
  try {
    pdfBlob = await captureReceiptAsPdfBlob(data);
  } catch (err: any) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: err?.message || 'Failed to generate receipt PDF' };
  }

  if (!pdfBlob) {
    if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
    return { success: false, error: 'Failed to generate receipt PDF' };
  }

  const fileName = `${receiptNo}-DrizzleDrop-Receipt.pdf`;
  const message = buildReceiptWhatsAppMessage(data, receiptNo);
  return shareOrOpenWhatsApp(pdfBlob, fileName, phone, message, `Receipt ${receiptNo}`, preOpenedWindow);
}
