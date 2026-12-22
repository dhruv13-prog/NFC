"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Plus,
  Download,
  FileSpreadsheet,
  Printer,
  CreditCard,
  ExternalLink,
  CheckSquare,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
import { QrPreview } from "@/components/qr/qr-preview";
import { exportBulkQrZip, exportCardsCsv } from "@/lib/qr-export";
import {
  CARD_STATUS_META,
  CARD_TYPE_LABELS,
  NFC_STATUS_META,
  formatDate,
} from "@/lib/utils";
import type {
  Card,
  CardBatch,
  CardStatus,
  CardType,
  Customer,
} from "@/types/database";

interface CardsInventoryClientProps {
  initialCards: Card[];
  batches: Pick<CardBatch, "id" | "batch_code" | "name">[];
  customers: Pick<Customer, "id" | "business_name" | "customer_name">[];
}

export function CardsInventoryClient({
  initialCards,
  batches,
  customers,
}: CardsInventoryClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialBatchFilter = searchParams.get("batch") || "all";

  const [cards, setCards] = useState<Card[]>(initialCards);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [batchFilter, setBatchFilter] = useState<string>(initialBatchFilter);
  const [customerFilter, setCustomerFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<CardStatus>("printed");
  const [updatingBulk, setUpdatingBulk] = useState(false);
  const [zipping, setZipping] = useState(false);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (q) {
        const matchesCode = c.card_code.toLowerCase().includes(q);
        const matchesCust = c.customer?.business_name
          ?.toLowerCase()
          .includes(q);
        if (!matchesCode && !matchesCust) return false;
      }
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (typeFilter !== "all" && c.card_type !== typeFilter) return false;
      if (batchFilter !== "all" && c.batch_id !== batchFilter) return false;
      if (customerFilter === "unassigned" && c.customer_id !== null) return false;
      if (
        customerFilter !== "all" &&
        customerFilter !== "unassigned" &&
        c.customer_id !== customerFilter
      ) {
        return false;
      }
      return true;
    });
  }, [cards, search, statusFilter, typeFilter, batchFilter, customerFilter]);

  const selectedCards = useMemo(
    () => filteredCards.filter((c) => selectedIds.has(c.id)),
    [filteredCards, selectedIds]
  );

  const allSelected =
    filteredCards.length > 0 &&
    filteredCards.every((c) => selectedIds.has(c.id));

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCards.map((c) => c.id)));
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkStatusApply() {
    if (selectedCards.length === 0) return;
    setUpdatingBulk(true);
    try {
      const res = await fetch("/api/admin/cards/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardIds: selectedCards.map((c) => c.id),
          status: bulkStatus,
          markPrinted: bulkStatus === "printed",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Bulk update failed");
        return;
      }
      const idSet = new Set(selectedCards.map((c) => c.id));
      setCards((prev) =>
        prev.map((c) =>
          idSet.has(c.id)
            ? {
                ...c,
                status: bulkStatus,
                is_printed: bulkStatus === "printed" ? true : c.is_printed,
              }
            : c
        )
      );
      toast.success(
        `Updated ${data.updatedCount} card(s) to ${CARD_STATUS_META[bulkStatus].label}`
      );
      setSelectedIds(new Set());
      router.refresh();
    } catch {
      toast.error("Failed to update selected cards");
    } finally {
      setUpdatingBulk(false);
    }
  }

  async function handleBulkZip() {
    const target = selectedCards.length > 0 ? selectedCards : filteredCards;
    if (target.length === 0) return;
    setZipping(true);
    try {
      await exportBulkQrZip(target, {}, "nfc-code-inventory-qr.zip");
      toast.success(`Downloaded ZIP for ${target.length} card(s)`);
    } catch {
      toast.error("Failed to generate ZIP");
    } finally {
      setZipping(false);
    }
  }

  const printTargets =
    selectedCards.length > 0 ? selectedCards : filteredCards.slice(0, 60);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Card Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, update statuses, program NFC, and export QR cards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportCardsCsv(
                selectedCards.length > 0 ? selectedCards : filteredCards
              )
            }
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={zipping || filteredCards.length === 0}
            onClick={handleBulkZip}
          >
            <Download className="h-4 w-4" />
            {zipping ? "Packing ZIP..." : "Export ZIP"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={filteredCards.length === 0}
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Print Sheet
          </Button>
          <Button size="sm" asChild>
            <Link href="/admin/cards/generate">
              <Plus className="h-4 w-4" />
              Generate QR
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <UiCard className="no-print p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search Card ID or customer..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {Object.entries(CARD_STATUS_META).map(([k, meta]) => (
              <option key={k} value={k}>
                {meta.label}
              </option>
            ))}
          </Select>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Card Types</option>
            {Object.entries(CARD_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
          >
            <option value="all">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_code} — {b.name}
              </option>
            ))}
          </Select>
          <Select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
          >
            <option value="all">All Customers</option>
            <option value="unassigned">Unassigned Only</option>
            {customers.map((cust) => (
              <option key={cust.id} value={cust.id}>
                {cust.business_name}
              </option>
            ))}
          </Select>
        </div>

        {/* Bulk action bar */}
        {selectedCards.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-900">
              <CheckSquare className="h-4 w-4 text-indigo-600" />
              <span>{selectedCards.length} card(s) selected</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="h-8 w-44 text-xs"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as CardStatus)}
              >
                {Object.entries(CARD_STATUS_META).map(([k, meta]) => (
                  <option key={k} value={k}>
                    Set: {meta.label}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                onClick={handleBulkStatusApply}
                disabled={updatingBulk}
              >
                {updatingBulk ? "Applying..." : "Apply Status"}
              </Button>
            </div>
          </div>
        )}
      </UiCard>

      {/* Inventory Table */}
      <div className="no-print">
        {filteredCards.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No cards match your filters"
            description="Generate a QR batch or adjust your search and filter criteria."
            action={
              <Button asChild>
                <Link href="/admin/cards/generate">Generate QR Cards</Link>
              </Button>
            }
          />
        ) : (
          <UiCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all filtered cards"
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </TableHead>
                  <TableHead>Card ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>NFC</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCards.map((card) => {
                  const statusMeta = CARD_STATUS_META[card.status];
                  const nfcMeta = NFC_STATUS_META[card.nfc_status];
                  return (
                    <TableRow
                      key={card.id}
                      data-selected={selectedIds.has(card.id)}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(card.id)}
                          onChange={() => toggleOne(card.id)}
                          aria-label={`Select ${card.card_code}`}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/cards/${card.id}`}
                          className="font-mono text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          {card.card_code}
                        </Link>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {card.is_printed ? "Printed" : "Not printed"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {CARD_TYPE_LABELS[card.card_type as CardType] ||
                          card.card_type}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${nfcMeta.badgeClass}`}
                        >
                          {nfcMeta.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {card.customer ? (
                          <Link
                            href={`/admin/customers/${card.customer.id}`}
                            className="font-medium text-slate-900 hover:text-indigo-600"
                          >
                            {card.customer.business_name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {card.batch?.batch_code || "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(card.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/admin/cards/${card.id}`}>Configure</Link>
                          </Button>
                          <Button variant="ghost" size="icon" asChild title="Test public route">
                            <Link href={`/c/${card.card_code}`} target="_blank">
                              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </UiCard>
        )}
      </div>

      {/* Hidden Printable Sheet (only shown when printing) */}
      <div className="hidden print:block">
        <h2 className="mb-4 text-lg font-semibold">
          NFC Code — Card Production Sheet ({printTargets.length} cards)
        </h2>
        <div className="print-sheet-grid">
          {printTargets.map((card) => (
            <div
              key={card.id}
              className="print-card-cell flex flex-col items-center rounded-lg border border-slate-300 p-3 text-center"
            >
              <QrPreview
                url={card.permanent_url}
                cardCode={card.card_code}
                sizeClass="h-32 w-32"
              />
              <p className="mt-2 font-mono text-xs font-bold">{card.card_code}</p>
              <p className="text-[10px] text-slate-500">{card.permanent_url}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
