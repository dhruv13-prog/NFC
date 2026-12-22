"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShoppingBag, Plus, Trash2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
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
import { CARD_TYPE_LABELS, formatCurrency, formatDate } from "@/lib/utils";
import type {
  Card,
  CardType,
  Customer,
  DeliveryStatus,
  Order,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";

interface OrdersClientProps {
  initialOrders: Order[];
  customers: Pick<Customer, "id" | "business_name" | "customer_name">[];
  availableCards: Pick<Card, "id" | "card_code" | "card_type" | "status">[];
  currencySymbol: string;
}

interface DraftLine {
  key: string;
  card_id: string;
  card_type: CardType;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
}

export function OrdersClient({
  initialOrders,
  customers,
  availableCards,
  currencySymbol,
}: OrdersClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectCustomer = searchParams.get("customer") || "";

  const [orders] = useState<Order[]>(initialOrders);
  const [modalOpen, setModalOpen] = useState(Boolean(preselectCustomer));
  const [submitting, setSubmitting] = useState(false);

  const [customerId, setCustomerId] = useState(preselectCustomer);
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("paid");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [amountPaid, setAmountPaid] = useState(0);
  const [deliveryStatus, setDeliveryStatus] =
    useState<DeliveryStatus>("processing");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftLine[]>([
    {
      key: "line-1",
      card_id: "",
      card_type: "google_review",
      description: "Smart NFC + QR Google Review Card",
      quantity: 1,
      unit_price: 499,
      discount: 0,
    },
  ]);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + Math.max(0, it.quantity * it.unit_price - it.discount),
        0
      ),
    [items]
  );
  const total = Math.max(0, subtotal - orderDiscount + tax);

  function addLine() {
    setItems((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}`,
        card_id: "",
        card_type: "digital_menu",
        description: "Smart QR/NFC Card",
        quantity: 1,
        unit_price: 499,
        discount: 0,
      },
    ]);
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Select a customer");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: customerId,
          discount: orderDiscount,
          tax,
          payment_status: paymentStatus,
          payment_method: paymentMethod,
          amount_paid: paymentStatus === "partially_paid" ? amountPaid : 0,
          delivery_status: deliveryStatus,
          notes,
          items: items.map((it) => ({
            card_id: it.card_id || null,
            card_type: it.card_type,
            description: it.description,
            quantity: it.quantity,
            unit_price: it.unit_price,
            discount: it.discount,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Order creation failed");
        return;
      }

      toast.success(`Order ${data.order.order_number} & invoice created`);
      setModalOpen(false);
      router.push(`/admin/orders/${data.order.id}`);
      router.refresh();
    } catch {
      toast.error("Failed to create order");
    } finally {
      setSubmitting(false);
    }
  }

  function paymentBadgeVariant(status: PaymentStatus) {
    if (status === "paid") return "success";
    if (status === "partially_paid") return "warning";
    if (status === "refunded") return "danger";
    return "secondary";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Sales & Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Record manual card sales, assign inventory cards, track payments, and
            generate invoices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/invoices">All Invoices</Link>
          </Button>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Create New Order
          </Button>
        </div>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No sales orders yet"
          description="Create your first order to assign cards to a business customer, track payment & delivery, and generate a PDF invoice."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Create First Order
            </Button>
          }
        />
      ) : (
        <UiCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-mono text-xs font-semibold text-indigo-700">
                    {order.order_number}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">
                      {order.customer?.business_name || "Customer"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.customer?.customer_name}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={paymentBadgeVariant(order.payment_status)}>
                      {order.payment_status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {order.delivery_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-semibold text-slate-950">
                    {formatCurrency(Number(order.total), currencySymbol)}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(order.ordered_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/admin/orders/${order.id}`}>
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </UiCard>
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Create Sales Order"
        description="Assign physical QR/NFC cards, calculate pricing, and automatically issue an invoice."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Customer *</Label>
              <Select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name} ({c.customer_name})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Delivery Status</Label>
              <Select
                value={deliveryStatus}
                onChange={(e) =>
                  setDeliveryStatus(e.target.value as DeliveryStatus)
                }
              >
                <option value="processing">Processing</option>
                <option value="ready">Ready</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Order Items / Cards</Label>
              <Button type="button" variant="outline" size="sm" onClick={addLine}>
                + Add Line Item
              </Button>
            </div>

            {items.map((item, idx) => (
              <div
                key={item.key}
                className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <Select
                    value={item.card_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const found = availableCards.find((c) => c.id === cid);
                      const copy = [...items];
                      copy[idx] = {
                        ...item,
                        card_id: cid,
                        card_type: found?.card_type || item.card_type,
                        description: found
                          ? `${CARD_TYPE_LABELS[found.card_type]} (${found.card_code})`
                          : item.description,
                        quantity: cid ? 1 : item.quantity,
                      };
                      setItems(copy);
                    }}
                  >
                    <option value="">Custom / Batch Qty</option>
                    {availableCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.card_code} ({c.status})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-3">
                  <Select
                    value={item.card_type}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = {
                        ...item,
                        card_type: e.target.value as CardType,
                      };
                      setItems(copy);
                    }}
                  >
                    {Object.entries(CARD_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <Input
                  className="sm:col-span-2"
                  placeholder="Description"
                  value={item.description}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...item, description: e.target.value };
                    setItems(copy);
                  }}
                />
                <Input
                  type="number"
                  min={1}
                  className="sm:col-span-1"
                  value={item.quantity}
                  disabled={Boolean(item.card_id)}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = {
                      ...item,
                      quantity: Math.max(1, Number(e.target.value) || 1),
                    };
                    setItems(copy);
                  }}
                />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  className="sm:col-span-2"
                  placeholder="Unit Price"
                  value={item.unit_price}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = {
                      ...item,
                      unit_price: Math.max(0, Number(e.target.value) || 0),
                    };
                    setItems(copy);
                  }}
                />
                <div className="flex items-center justify-end sm:col-span-1">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setItems(items.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Order Discount</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={orderDiscount}
                onChange={(e) =>
                  setOrderDiscount(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Tax</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={tax}
                onChange={(e) =>
                  setTax(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Payment Status</Label>
              <Select
                value={paymentStatus}
                onChange={(e) =>
                  setPaymentStatus(e.target.value as PaymentStatus)
                }
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="partially_paid">Partially Paid</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Payment Method</Label>
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </Select>
            </div>
          </div>

          {paymentStatus === "partially_paid" && (
            <div className="space-y-1 max-w-xs">
              <Label>Amount Paid Now</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={amountPaid}
                onChange={(e) =>
                  setAmountPaid(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </div>
          )}

          <div className="space-y-1">
            <Label>Order Notes</Label>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs text-slate-500">
              Subtotal: {formatCurrency(subtotal, currencySymbol)}
            </span>
            <span className="text-base font-semibold text-slate-950">
              Total: {formatCurrency(total, currencySymbol)}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create Order & Generate Invoice"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
