"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, CreditCard, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card as UiCard,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type {
  DeliveryStatus,
  Invoice,
  Order,
  OrderItem,
  Payment,
  PaymentMethod,
  PaymentStatus,
  PlatformSettings,
} from "@/types/database";

interface OrderDetailClientProps {
  order: Order;
  items: OrderItem[];
  payments: Payment[];
  invoice: Invoice | null;
  settings: PlatformSettings | null;
}

export function OrderDetailClient({
  order: initialOrder,
  items,
  payments: initialPayments,
  invoice,
  settings,
}: OrderDetailClientProps) {
  const router = useRouter();
  const [order, setOrder] = useState(initialOrder);
  const [payments, setPayments] = useState(initialPayments);
  const [payAmount, setPayAmount] = useState(
    Math.max(
      0,
      Number(initialOrder.total) -
        initialPayments.reduce((s, p) => s + Number(p.amount), 0)
    )
  );
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [payRef, setPayRef] = useState("");
  const [recordingPay, setRecordingPay] = useState(false);

  const currencySymbol = settings?.currency_symbol || "₹";

  async function updateStatuses(
    patch: Partial<{ payment_status: PaymentStatus; delivery_status: DeliveryStatus }>
  ) {
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Update failed");
        return;
      }
      setOrder((prev) => ({ ...prev, ...data.order }));
      toast.success("Order updated");
      router.refresh();
    } catch {
      toast.error("Failed to update order");
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (payAmount <= 0) return;
    setRecordingPay(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: payAmount,
          payment_method: payMethod,
          reference_number: payRef || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Payment failed");
        return;
      }
      toast.success("Payment recorded");
      setPayRef("");
      router.refresh();
      setPayments((prev) => [
        {
          id: `temp-${Date.now()}`,
          order_id: order.id,
          customer_id: order.customer_id,
          amount: payAmount,
          payment_method: payMethod,
          status: "paid",
          reference_number: payRef || null,
          paid_at: new Date().toISOString(),
          notes: null,
        },
        ...prev,
      ]);
      setOrder((prev) => ({ ...prev, payment_status: data.payment_status }));
    } catch {
      toast.error("Failed to record payment");
    } finally {
      setRecordingPay(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/orders">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-2xl font-semibold text-slate-950">
                {order.order_number}
              </h1>
              <Badge
                variant={
                  order.payment_status === "paid" ? "success" : "warning"
                }
              >
                {order.payment_status}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {order.customer?.business_name} · Ordered{" "}
              {formatDateTime(order.ordered_at)}
            </p>
          </div>
        </div>

        {invoice && (
          <Button
            onClick={() =>
              downloadInvoicePdf({
                invoice: { ...invoice, customer: order.customer },
                items,
                settings,
              })
            }
          >
            <Download className="h-4 w-4" />
            Download PDF Invoice ({invoice.invoice_number})
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <UiCard>
            <CardHeader>
              <CardTitle>Order Items</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead>Linked Card</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((it) => (
                    <TableRow key={it.id}>
                      <TableCell className="font-medium text-slate-900">
                        {it.description}
                      </TableCell>
                      <TableCell>
                        {it.card ? (
                          <Link
                            href={`/admin/cards/${it.card.id}`}
                            className="font-mono text-xs text-indigo-600 hover:underline"
                          >
                            {it.card.card_code}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>{it.quantity}</TableCell>
                      <TableCell>
                        {formatCurrency(Number(it.unit_price), currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(Number(it.line_total), currencySymbol)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="mt-4 flex flex-col items-end gap-1 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <div>
                  Subtotal:{" "}
                  <strong className="text-slate-900">
                    {formatCurrency(Number(order.subtotal), currencySymbol)}
                  </strong>
                </div>
                <div>
                  Discount:{" "}
                  <strong>
                    - {formatCurrency(Number(order.discount), currencySymbol)}
                  </strong>
                </div>
                <div>
                  Tax:{" "}
                  <strong>
                    {formatCurrency(Number(order.tax), currencySymbol)}
                  </strong>
                </div>
                <div className="mt-1 text-base font-semibold text-slate-950">
                  Grand Total:{" "}
                  {formatCurrency(Number(order.total), currencySymbol)}
                </div>
              </div>
            </CardContent>
          </UiCard>

          <UiCard>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {payments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold uppercase text-slate-800">
                          {p.payment_method.replace("_", " ")}
                        </span>
                        {p.reference_number && (
                          <span className="ml-2 font-mono text-slate-500">
                            Ref: {p.reference_number}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400">
                          {formatDateTime(p.paid_at)}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {formatCurrency(Number(p.amount), currencySymbol)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleRecordPayment}
                className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-4"
              >
                <Input
                  type="number"
                  min={1}
                  step="0.01"
                  placeholder="Amount"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
                />
                <Select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as PaymentMethod)
                  }
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </Select>
                <Input
                  placeholder="Reference # (optional)"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={recordingPay}>
                  <Plus className="h-3.5 w-3.5" />
                  {recordingPay ? "Saving..." : "Record Payment"}
                </Button>
              </form>
            </CardContent>
          </UiCard>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <UiCard>
            <CardHeader>
              <CardTitle>Fulfillment & Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Payment Status</Label>
                <Select
                  value={order.payment_status}
                  onChange={(e) =>
                    updateStatuses({
                      payment_status: e.target.value as PaymentStatus,
                    })
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="refunded">Refunded</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Delivery Status</Label>
                <Select
                  value={order.delivery_status}
                  onChange={(e) =>
                    updateStatuses({
                      delivery_status: e.target.value as DeliveryStatus,
                    })
                  }
                >
                  <option value="processing">Processing</option>
                  <option value="ready">Ready</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                </Select>
              </div>
            </CardContent>
          </UiCard>

          <UiCard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CreditCard className="h-4 w-4 text-indigo-600" />
                Customer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs text-slate-600">
              <p className="text-sm font-semibold text-slate-900">
                {order.customer?.business_name}
              </p>
              <p>{order.customer?.customer_name}</p>
              {order.customer?.phone && <p>{order.customer.phone}</p>}
              {order.customer?.email && <p>{order.customer.email}</p>}
              <div className="pt-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/customers/${order.customer_id}`}>
                    Open Customer CRM
                  </Link>
                </Button>
              </div>
            </CardContent>
          </UiCard>
        </div>
      </div>
    </div>
  );
}
