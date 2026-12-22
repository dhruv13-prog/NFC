"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  Search,
  FileSpreadsheet,
  Building2,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
} from "lucide-react";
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
import { escapeCsvCell, formatDate } from "@/lib/utils";
import type { BusinessType, Customer } from "@/types/database";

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

interface CustomerWithCounts extends Customer {
  card_count?: number;
}

interface CustomersClientProps {
  initialCustomers: CustomerWithCounts[];
}

export function CustomersClient({ initialCustomers }: CustomersClientProps) {
  const router = useRouter();
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    customer_name: "",
    business_name: "",
    business_type: "Restaurant" as BusinessType,
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    website: "",
    google_business_url: "",
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (typeFilter !== "all" && c.business_type !== typeFilter) return false;
      if (q) {
        const hay = `${c.business_name} ${c.customer_name} ${c.city || ""} ${c.phone || ""} ${c.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, search, typeFilter, statusFilter]);

  async function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not create customer");
        return;
      }
      setCustomers((prev) => [{ ...data.customer, card_count: 0 }, ...prev]);
      setModalOpen(false);
      setForm({
        customer_name: "",
        business_name: "",
        business_type: "Restaurant",
        phone: "",
        email: "",
        address: "",
        city: "",
        state: "",
        website: "",
        google_business_url: "",
        notes: "",
      });
      toast.success("Customer added");
      router.refresh();
    } catch {
      toast.error("Failed to create customer");
    } finally {
      setSaving(false);
    }
  }

  function exportCustomersCsv() {
    const headers = [
      "Business Name",
      "Customer Name",
      "Business Type",
      "Phone",
      "Email",
      "Address",
      "City",
      "State",
      "Website",
      "Google Business URL",
      "Status",
      "Date Added",
    ];
    const rows = filtered.map((c) => [
      escapeCsvCell(c.business_name),
      escapeCsvCell(c.customer_name),
      escapeCsvCell(c.business_type),
      escapeCsvCell(c.phone || ""),
      escapeCsvCell(c.email || ""),
      escapeCsvCell(c.address || ""),
      escapeCsvCell(c.city || ""),
      escapeCsvCell(c.state || ""),
      escapeCsvCell(c.website || ""),
      escapeCsvCell(c.google_business_url || ""),
      escapeCsvCell(c.status),
      escapeCsvCell(c.created_at),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nfc-code-customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Customers CRM
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage restaurants, cafés, hotels, retail stores, and business clients.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCustomersCsv}>
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>
      </div>

      <UiCard className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search business, contact, city..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Business Types</option>
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="active">Active Customers</option>
            <option value="archived">Archived</option>
            <option value="all">All Statuses</option>
          </Select>
        </div>
      </UiCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Add your first restaurant, café, hotel, or retail business customer to assign cards and track orders."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Business Customer
            </Button>
          }
        />
      ) : (
        <UiCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Contact Person</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Cards</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((cust) => (
                <TableRow key={cust.id}>
                  <TableCell>
                    <Link
                      href={`/admin/customers/${cust.id}`}
                      className="flex items-center gap-2 font-medium text-slate-950 hover:text-indigo-600"
                    >
                      <Building2 className="h-4 w-4 text-slate-400" />
                      <span>{cust.business_name}</span>
                    </Link>
                    {cust.status === "archived" && (
                      <Badge variant="secondary" className="mt-1">
                        Archived
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-800">
                      {cust.customer_name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
                      {cust.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {cust.phone}
                        </span>
                      )}
                      {cust.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {cust.email}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{cust.business_type}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {cust.city || cust.state ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {[cust.city, cust.state].filter(Boolean).join(", ")}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {cust.card_count ?? 0} cards
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(cust.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/admin/customers/${cust.id}`}>
                        Open CRM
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
        title="Add Business Customer"
        description="Create a business profile to assign QR/NFC cards, landing pages, and sales orders."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Business Name *</Label>
              <Input
                required
                placeholder="e.g. Aroma Roasters Café"
                value={form.business_name}
                onChange={(e) =>
                  setForm({ ...form, business_name: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Contact / Owner Name *</Label>
              <Input
                required
                placeholder="e.g. Rohan Sharma"
                value={form.customer_name}
                onChange={(e) =>
                  setForm({ ...form, customer_name: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Business Type *</Label>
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
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="owner@business.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Website</Label>
              <Input
                type="url"
                placeholder="https://business.com"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Google Business Profile / Review URL</Label>
              <Input
                type="url"
                placeholder="https://g.page/r/..."
                value={form.google_business_url}
                onChange={(e) =>
                  setForm({ ...form, google_business_url: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Street Address</Label>
              <Input
                placeholder="Shop 14, Main Market Road"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>State</Label>
              <Input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Customer"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
