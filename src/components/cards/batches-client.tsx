"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Layers, Plus, Printer, Download, FileSpreadsheet, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card as UiCard } from "@/components/ui/card";
import { CARD_TYPE_LABELS, formatDate } from "@/lib/utils";
import { exportBulkQrZip, exportCardsCsv } from "@/lib/qr-export";
import type { Card, CardBatch } from "@/types/database";

interface BatchesClientProps {
  initialBatches: CardBatch[];
}

export function BatchesClient({ initialBatches }: BatchesClientProps) {
  const [batches, setBatches] = useState(initialBatches);
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);

  async function fetchBatchCards(batchId: string): Promise<Card[]> {
    const res = await fetch(`/api/admin/batches/${batchId}/cards`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load batch cards");
    return data.cards ?? [];
  }

  async function handleExportCsv(batch: CardBatch) {
    setBusyBatchId(batch.id);
    try {
      const cards = await fetchBatchCards(batch.id);
      exportCardsCsv(cards, `${batch.batch_code}.csv`);
      toast.success(`Exported ${cards.length} cards to CSV`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusyBatchId(null);
    }
  }

  async function handleExportZip(batch: CardBatch) {
    setBusyBatchId(batch.id);
    try {
      const cards = await fetchBatchCards(batch.id);
      await exportBulkQrZip(cards, {}, `${batch.batch_code}-qr.zip`);
      toast.success(`Downloaded ZIP for ${batch.batch_code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ZIP export failed");
    } finally {
      setBusyBatchId(null);
    }
  }

  async function handleMarkPrinted(batch: CardBatch) {
    setBusyBatchId(batch.id);
    try {
      const cards = await fetchBatchCards(batch.id);
      if (cards.length === 0) return;
      const res = await fetch("/api/admin/cards/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardIds: cards.map((c) => c.id),
          status: "printed",
          markPrinted: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to mark batch printed");
      setBatches((prev) =>
        prev.map((b) =>
          b.id === batch.id ? { ...b, printed_count: b.quantity } : b
        )
      );
      toast.success(`${batch.batch_code} marked as Printed`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyBatchId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Card Batches
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track manufacturing runs, printed quantities, and bulk exports.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/cards/generate">
            <Plus className="h-4 w-4" />
            New QR Batch
          </Link>
        </Button>
      </div>

      {batches.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No card batches yet"
          description="Generate your first single or bulk QR batch to start manufacturing physical cards."
          action={
            <Button asChild>
              <Link href="/admin/cards/generate">Generate QR Batch</Link>
            </Button>
          }
        />
      ) : (
        <UiCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Default Type</TableHead>
                <TableHead>Sequence Range</TableHead>
                <TableHead>Printed</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs font-semibold text-indigo-700">
                    {b.batch_code}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{b.name}</p>
                    {b.notes && (
                      <p className="max-w-xs truncate text-xs text-slate-400">
                        {b.notes}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {CARD_TYPE_LABELS[b.card_type] || b.card_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">
                    {b.prefix}-{String(b.start_sequence).padStart(6, "0")} →{" "}
                    {b.prefix}-{String(b.end_sequence).padStart(6, "0")}
                    <span className="ml-2 text-slate-400">({b.quantity})</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        b.printed_count >= b.quantity ? "success" : "outline"
                      }
                    >
                      {b.printed_count} / {b.quantity}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(b.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyBatchId === b.id}
                        onClick={() => handleExportCsv(b)}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        CSV
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyBatchId === b.id}
                        onClick={() => handleExportZip(b)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        ZIP
                      </Button>
                      {b.printed_count < b.quantity && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyBatchId === b.id}
                          onClick={() => handleMarkPrinted(b)}
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Mark Printed
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/admin/cards?batch=${b.id}`}>
                          Cards
                          <ArrowRight className="h-3.5 w-3.5" />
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
