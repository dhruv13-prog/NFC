import QRCode from "qrcode";
import JSZip from "jszip";
import { escapeCsvCell } from "@/lib/utils";
import type { Card } from "@/types/database";

export interface QrRenderOptions {
  fgColor?: string;
  bgColor?: string;
  size?: number;
  includeLogo?: boolean;
  includeLabel?: boolean;
  labelText?: string;
}

/**
 * Generates an SVG string for a permanent card URL.
 */
export async function generateQrSvg(
  url: string,
  options: QrRenderOptions = {}
): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: options.includeLogo ? "H" : "M",
    margin: 2,
    width: options.size || 512,
    color: {
      dark: options.fgColor || "#0F172A",
      light: options.bgColor || "#FFFFFF",
    },
  });
}

/**
 * Generates a high-resolution PNG Data URL (with optional center NFC Code emblem and bottom label).
 */
export async function generateQrPngDataUrl(
  url: string,
  options: QrRenderOptions = {}
): Promise<string> {
  const size = options.size || 768;
  const fg = options.fgColor || "#0F172A";
  const bg = options.bgColor || "#FFFFFF";
  const labelHeight = options.includeLabel && options.labelText ? Math.round(size * 0.12) : 0;

  const qrDataUrl = await QRCode.toDataURL(url, {
    errorCorrectionLevel: options.includeLogo ? "H" : "M",
    margin: 2,
    width: size,
    color: {
      dark: fg,
      light: bg,
    },
  });

  if (typeof document === "undefined") {
    return qrDataUrl;
  }

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size + labelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return qrDataUrl;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, size, size);
      resolve();
    };
    img.onerror = () => reject(new Error("Failed to render QR canvas"));
    img.src = qrDataUrl;
  });

  if (options.includeLogo) {
    const badgeSize = Math.round(size * 0.18);
    const x = Math.round((size - badgeSize) / 2);
    const y = Math.round((size - badgeSize) / 2);
    const r = Math.round(badgeSize * 0.22);

    // Clear padded white quiet zone around emblem
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 6, badgeSize + 12, badgeSize + 12, r + 4);
    ctx.fill();

    // Draw indigo emblem badge
    ctx.fillStyle = "#4F46E5";
    ctx.beginPath();
    ctx.roundRect(x, y, badgeSize, badgeSize, r);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(badgeSize * 0.34)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NFC", size / 2, size / 2);
  }

  if (labelHeight > 0 && options.labelText) {
    ctx.fillStyle = fg;
    ctx.font = `600 ${Math.round(labelHeight * 0.42)}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(options.labelText, size / 2, size + labelHeight * 0.42);
  }

  return canvas.toDataURL("image/png");
}

export function triggerDownload(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadQrSvg(cardCode: string, url: string, options: QrRenderOptions = {}) {
  const svg = await generateQrSvg(url, options);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, `${cardCode}.svg`);
  URL.revokeObjectURL(objectUrl);
}

export async function downloadQrPng(cardCode: string, url: string, options: QrRenderOptions = {}) {
  const dataUrl = await generateQrPngDataUrl(url, {
    ...options,
    labelText: options.labelText ?? cardCode,
  });
  triggerDownload(dataUrl, `${cardCode}.png`);
}

export function exportCardsCsv(cards: Card[], filename = "nfc-code-cards.csv") {
  const headers = [
    "Card ID",
    "Permanent QR URL",
    "NFC Tracking URL",
    "Status",
    "NFC Status",
    "Card Type",
    "Printed",
    "Customer",
    "Created At",
  ];
  const rows = cards.map((c) => [
    escapeCsvCell(c.card_code),
    escapeCsvCell(c.permanent_url),
    escapeCsvCell(c.nfc_tracking_url),
    escapeCsvCell(c.status),
    escapeCsvCell(c.nfc_status),
    escapeCsvCell(c.card_type),
    escapeCsvCell(c.is_printed ? "Yes" : "No"),
    escapeCsvCell(c.customer?.business_name || ""),
    escapeCsvCell(c.created_at),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, filename);
  URL.revokeObjectURL(objectUrl);
}

export async function exportBulkQrZip(
  cards: Card[],
  options: QrRenderOptions = {},
  filename = "nfc-code-qr-bundle.zip",
  onProgress?: (done: number, total: number) => void
) {
  const zip = new JSZip();
  const pngFolder = zip.folder("png");
  const svgFolder = zip.folder("svg");

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const cardOpts: QrRenderOptions = {
      ...options,
      fgColor: card.qr_options?.fg_color || options.fgColor || "#0F172A",
      bgColor: card.qr_options?.bg_color || options.bgColor || "#FFFFFF",
      includeLogo: card.qr_options?.include_logo ?? options.includeLogo ?? false,
      includeLabel: card.qr_options?.include_label ?? options.includeLabel ?? true,
      labelText: card.card_code,
    };

    const [pngDataUrl, svgText] = await Promise.all([
      generateQrPngDataUrl(card.permanent_url, cardOpts),
      generateQrSvg(card.permanent_url, cardOpts),
    ]);

    const base64 = pngDataUrl.split(",")[1];
    if (base64 && pngFolder) {
      pngFolder.file(`${card.card_code}.png`, base64, { base64: true });
    }
    if (svgFolder) {
      svgFolder.file(`${card.card_code}.svg`, svgText);
    }

    onProgress?.(i + 1, cards.length);
  }

  // Include manifest CSV inside the ZIP
  const manifestLines = [
    "card_code,permanent_url,nfc_tracking_url,card_type,status",
    ...cards.map(
      (c) =>
        `${escapeCsvCell(c.card_code)},${escapeCsvCell(c.permanent_url)},${escapeCsvCell(c.nfc_tracking_url)},${escapeCsvCell(c.card_type)},${escapeCsvCell(c.status)}`
    ),
  ];
  zip.file("manifest.csv", manifestLines.join("\n"));

  const blob = await zip.generateAsync({ type: "blob" });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, filename);
  URL.revokeObjectURL(objectUrl);
}
