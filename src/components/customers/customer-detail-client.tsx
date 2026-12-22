"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Archive,
  Trash2,
  CreditCard,
  Plus,
  ShoppingBag,
  BarChart3,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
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
import {
  CARD_STATUS_META,
  CARD_TYPE_LABELS,
  formatCurrency,
  formatDate,
} from "@/lib/utils";
import type {
  BusinessType,
  Card,
  Customer,
  Order,
} from "@/types/database";

const BUSINESS_TYPES: BusinessType[] = [
  "Restaurant",
  "Café",
  "Hotel",
  "Retail Store",
  "Salon",
  "Supplier",
  "Professional",
  "Other",
];

interface CustomerDetailClientProps {
  customer: Customer;
  assignedCards: Card[];
  unassignedCards: Pick<Card, "id" | "card_code" | "card_type" | "status">[];
  orders: Order[];
  totalScans: number;
  qrScans: number;
  nfcScans: number;
  currencySymbol: string;
}

export function CustomerDetailClient({
  customer: initialCustomer,
  assignedCards,
  unassignedCards,
  orders,
  totalScans,
  qrScans,
  nfcScans,
  currencySymbol,
}: CustomerDetailClientProps) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const [saving, setSaving] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [assigning, setAssigning] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    customer_name: initialCustomer.customer_name,
    business_name: initialCustomer.business_name,
    business_type: initialCustomer.business_type,
    phone: initialCustomer.phone || "",
    email: initialCustomer.email || "",
    address: initialCustomer.address || "",
    city: initialCustomer.city || "",
    state: initialCustomer.state || "",
    website: initialCustomer.website || "",
    google_business_url: initialCustomer.google_business_url || "",
    notes: initialCustomer.notes || "",
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Update failed");
        return;
      }
      setCustomer(data.customer);
      toast.success("Customer updated");
      router.refresh();
    } catch {
      toast.error("Failed to save customer");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive() {
    const nextStatus = customer.status === "active" ? "archived" : "active";
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Status change failed");
        return;
      }
      setCustomer(data.customer);
      toast.success(
        nextStatus === "archived" ? "Customer archived" : "Customer restored"
      );
      router.refresh();
    } catch {
      toast.error("Failed to change customer status");
    }
  }

  async function handleAssignCards() {
    if (selectedCardIds.size === 0) return;
    setAssigning(true);
    try {
      const res = await fetch(
        `/api/admin/customers/${customer.id}/assign-cards`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardIds: Array.from(selectedCardIds) }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Assignment failed");
        return;
      }
      toast.success(`Assigned ${data.assignedCount} card(s)`);
      setAssignOpen(false);
      setSelectedCardIds(new Set());
      router.refresh();
    } catch {
      toast.error("Failed to assign cards");
    } finally {
      setAssigning(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Delete failed");
        setDeleting(false);
        return;
      }
      toast.success("Customer deleted");
      router.push("/admin/customers");
      router.refresh();
    } catch {
      toast.error("Failed to delete customer");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/customers">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
                {customer.business_name}
              </h1>
              <Badge variant={customer.status === "active" ? "success" : "secondary"}>
                {customer.status}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {customer.customer_name} · {customer.business_type} · Added{" "}
              {formatDate(customer.created_at)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleToggleArchive}>
            <Archive className="h-4 w-4" />
            {customer.status === "active" ? "Archive" : "Restore"}
          </Button>
          {orders.length === 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Customer Scan Analytics Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <UiCard className="p-4">
          <p className="text-xs font-medium text-slate-500">Assigned Cards</p>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {assignedCards.length}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <p className="text-xs font-medium text-slate-500">Total Visits</p>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {totalScans}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <p className="text-xs font-medium text-slate-500">QR / NFC Split</p>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {qrScans} <span className="text-sm text-slate-400">/</span> {nfcScans}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <p className="text-xs font-medium text-slate-500">Sales Orders</p>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {orders.length}
          </p>
        </UiCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Edit Profile Form */}
        <UiCard className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Business Profile</CardTitle>
            <CardDescription>Contact & business metadata</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1">
                <Label>Business Name</Label>
                <Input
                  required
                  value={form.business_name}
                  onChange={(e) =>
                    setForm({ ...form, business_name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Contact Name</Label>
                  <Input
                    required
                    value={form.customer_name}
                    onChange={(e) =>
                      setForm({ ...form, customer_name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Business Type</Label>
                  <Select
                    value={form.business_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        business_type: e.target.value as BusinessType,
                      })
                    }
                  >
                    {BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Website</Label>
                <Input
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Google Business URL</Label>
                <Input
                  type="url"
                  value={form.google_business_url}
                  onChange={(e) =>
                    setForm({ ...form, google_business_url: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>State</Label>
                  <Input
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Update Customer"}
              </Button>
            </form>
          </CardContent>
        </UiCard>

        {/* Right: Assigned Cards + Sales History */}
        <div className="space-y-6 lg:col-span-7">
          <UiCard>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-indigo-600" />
                  Assigned Cards
                </CardTitle>
                <CardDescription>
                  Physical QR & NFC cards linked to {customer.business_name}
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setAssignOpen(true)}>
                <Plus className="h-4 w-4" />
                Assign Cards
              </Button>
            </CardHeader>
            <CardContent>
              {assignedCards.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No cards assigned yet. Click &ldquo;Assign Cards&rdquo; to
                  link inventory cards.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Card ID</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignedCards.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono text-xs font-semibold text-indigo-700">
                          {c.card_code}
                        </TableCell>
                        <TableCell className="text-xs">
                          {CARD_TYPE_LABELS[c.card_type]}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${CARD_STATUS_META[c.status].badgeClass}`}
                          >
                            {CARD_STATUS_META[c.status].label}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1">
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/admin/cards/${c.id}`}>Manage</Link>
                            </Button>
                            <Button variant="ghost" size="icon" asChild>
                              <Link href={`/c/${c.card_code}`} target="_blank">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </UiCard>

          <UiCard>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-emerald-600" />
                  Sales History
                </CardTitle>
                <CardDescription>Orders placed for this customer</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/orders?customer=${customer.id}`}>
                  New Order
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No orders recorded for this customer yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Delivery</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">View</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {o.order_number}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              o.payment_status === "paid" ? "success" : "warning"
                            }
                          >
                            {o.payment_status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs capitalize">
                          {o.delivery_status}
                        </TableCell>
                        <TableCell className="font-medium">
                          {formatCurrency(Number(o.total), currencySymbol)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/admin/orders/${o.id}`}>Open</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </UiCard>

          <UiCard className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-xs text-slate-600">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              <span>
                Need detailed charts for {customer.business_name}?
              </span>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/admin/analytics?customer=${customer.id}`}>
                View Customer Analytics
              </Link>
            </Button>
          </UiCard>
        </div>
      </div>

      {/* Assign Multiple Cards Dialog */}
      <Dialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign Unassigned Inventory Cards"
        description={`Select one or more unassigned cards to link to ${customer.business_name}.`}
      >
        <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
          {unassignedCards.length === 0 ? (
            <p className="p-4 text-center text-xs text-slate-500">
              No unassigned cards available. Generate a new QR batch first.
            </p>
          ) : (
            unassignedCards.map((c) => {
              const checked = selectedCardIds.has(c.id);
              return (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setSelectedCardIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(c.id)) next.delete(c.id);
                          else next.add(c.id);
                          return next;
                        });
                      }}
                    />
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {c.card_code}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {CARD_TYPE_LABELS[c.card_type]}
                  </span>
                </label>
              );
            })
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAssignOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleAssignCards}
            disabled={assigning || selectedCardIds.size === 0}
          >
            {assigning
              ? "Assigning..."
              : `Assign ${selectedCardIds.size || ""} Card(s)`}
          </Button>
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${customer.business_name}?`}
        description="This permanently removes this customer record. Linked cards will become unassigned."
        confirmLabel="Delete Customer"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
