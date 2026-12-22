"use client";

import React from "react";
import Link from "next/link";
import { FileText, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Card as UiCard } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Invoice, OrderItem, PlatformSettings } from "@/types/database";

interface InvoiceWithItems extends Invoice {
  items?: OrderItem[];
}

interface InvoicesClientProps {
  invoices: InvoiceWithItems[];
  settings: PlatformSettings | null;
}

export function InvoicesClient({ invoices, settings }: InvoicesClientProps) {
  const currencySymbol = settings?.currency_symbol || "₹";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View generated customer invoices and export downloadable PDFs.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/orders">Create Sales Order</Link>
        </Button>
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices issued yet"
          description="Invoices are automatically generated whenever you create a sales order."
          action={
            <Button asChild>
              <Link href="/admin/orders">Go to Orders</Link>
            </Button>
          }
        />
      ) : (
        <UiCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">PDF & Order</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs font-semibold text-indigo-700">
                    {inv.invoice_number}
                  </TableCell>
                  <TableCell className="font-medium text-slate-900">
                    {inv.customer?.business_name || "Customer"}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(inv.issue_date)}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {formatCurrency(Number(inv.total), currencySymbol)}
                  </TableCell>
                  <TableCell className="text-emerald-700">
                    {formatCurrency(Number(inv.amount_paid), currencySymbol)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        inv.status === "paid"
                          ? "success"
                          : inv.status === "partially_paid"
                          ? "warning"
                          : "secondary"
                      }
                    >
                      {inv.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          downloadInvoicePdf({
                            invoice: inv,
                            items: inv.items ?? [],
                            settings,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/admin/orders/${inv.order_id}`}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </UiCard>
      )}
    </div>
  );
}
