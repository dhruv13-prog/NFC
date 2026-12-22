import jsPDF from "jspdf";
import type { Invoice, OrderItem, PlatformSettings } from "@/types/database";

export function downloadInvoicePdf(params: {
  invoice: Invoice;
  items: OrderItem[];
  settings?: Partial<PlatformSettings> | null;
}) {
  const { invoice, items, settings } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const currency = settings?.currency_code || "INR";
  const brand = settings?.platform_name || "NFC Code";

  let y = 50;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(79, 70, 229);
  doc.text(brand, 48, y);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  y += 18;
  if (settings?.business_email) {
    doc.text(settings.business_email, 48, y);
    y += 14;
  }
  if (settings?.business_phone) {
    doc.text(settings.business_phone, 48, y);
    y += 14;
  }
  if (settings?.business_address) {
    doc.text(settings.business_address, 48, y);
  }

  // Invoice Title Block (Right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("INVOICE", 547, 50, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Invoice #: ${invoice.invoice_number}`, 547, 70, { align: "right" });
  doc.text(`Issue Date: ${invoice.issue_date}`, 547, 85, { align: "right" });
  doc.text(`Status: ${invoice.status.toUpperCase()}`, 547, 100, {
    align: "right",
  });

  // Bill To
  y = 145;
  doc.setDrawColor(226, 232, 240);
  doc.line(48, y - 16, 547, y - 16);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text("BILL TO", 48, y);

  y += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.customer?.business_name || "Customer", 48, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  y += 15;
  if (invoice.customer?.customer_name) {
    doc.text(`Attn: ${invoice.customer.customer_name}`, 48, y);
    y += 14;
  }
  if (invoice.customer?.phone) {
    doc.text(`Phone: ${invoice.customer.phone}`, 48, y);
    y += 14;
  }
  if (invoice.customer?.email) {
    doc.text(`Email: ${invoice.customer.email}`, 48, y);
    y += 14;
  }

  // Table Header
  y = Math.max(y + 24, 245);
  doc.setFillColor(248, 250, 252);
  doc.rect(48, y - 14, 499, 24, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("DESCRIPTION", 56, y);
  doc.text("QTY", 350, y, { align: "right" });
  doc.text("UNIT PRICE", 440, y, { align: "right" });
  doc.text("TOTAL", 539, y, { align: "right" });

  // Line Items
  y += 22;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);

  for (const item of items) {
    doc.text(item.description.slice(0, 52), 56, y);
    doc.text(String(item.quantity), 350, y, { align: "right" });
    doc.text(`${currency} ${Number(item.unit_price).toFixed(2)}`, 440, y, {
      align: "right",
    });
    doc.text(`${currency} ${Number(item.line_total).toFixed(2)}`, 539, y, {
      align: "right",
    });
    y += 20;
    doc.setDrawColor(241, 245, 249);
    doc.line(48, y - 8, 547, y - 8);
  }

  // Totals
  y += 18;
  const labelX = 415;
  const valX = 539;

  doc.setFontSize(10);
  doc.text("Subtotal:", labelX, y, { align: "right" });
  doc.text(`${currency} ${Number(invoice.subtotal).toFixed(2)}`, valX, y, {
    align: "right",
  });

  y += 18;
  doc.text("Discount:", labelX, y, { align: "right" });
  doc.text(`- ${currency} ${Number(invoice.discount).toFixed(2)}`, valX, y, {
    align: "right",
  });

  y += 18;
  doc.text("Tax:", labelX, y, { align: "right" });
  doc.text(`${currency} ${Number(invoice.tax).toFixed(2)}`, valX, y, {
    align: "right",
  });

  y += 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Total:", labelX, y, { align: "right" });
  doc.text(`${currency} ${Number(invoice.total).toFixed(2)}`, valX, y, {
    align: "right",
  });

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(16, 185, 129);
  doc.text("Amount Paid:", labelX, y, { align: "right" });
  doc.text(`${currency} ${Number(invoice.amount_paid).toFixed(2)}`, valX, y, {
    align: "right",
  });

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Thank you for choosing ${brand} — Dynamic QR & NFC Business Solutions.`,
    48,
    780
  );

  doc.save(`${invoice.invoice_number}.pdf`);
}
