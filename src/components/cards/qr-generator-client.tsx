"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  QrCode,
  Download,
  FileSpreadsheet,
  Printer,
  Archive,
  CheckCircle2,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { QrPreview } from "@/components/qr/qr-preview";
import {
  downloadQrPng,
  downloadQrSvg,
  exportBulkQrZip,
  exportCardsCsv,
} from "@/lib/qr-export";
import { CARD_TYPE_LABELS } from "@/lib/utils";
import type { Card, CardType } from "@/types/database";

interface QrGeneratorClientProps {
  defaultPrefix: string;
  defaultCardType: CardType;
  defaultFgColor: string;
  defaultBgColor: string;
  defaultIncludeLogo: boolean;
  appDomain: string;
}

const PRESET_QUANTITIES = [1, 10, 50, 100, 500];

export function QrGeneratorClient({
  defaultPrefix,
  defaultCardType,
  defaultFgColor,
  defaultBgColor,
  defaultIncludeLogo,
  appDomain,
}: QrGeneratorClientProps) {
  const [batchName, setBatchName] = useState(
    `Production Run ${new Date().toISOString().slice(0, 10)}`
  );
  const [quantity, setQuantity] = useState<number>(10);
  const [cardType, setCardType] = useState<CardType>(defaultCardType);
  const [prefix, setPrefix] = useState(defaultPrefix || "NFC");
  const [notes, setNotes] = useState("");
  const [fgColor, setFgColor] = useState(defaultFgColor || "#0F172A");
  const [bgColor, setBgColor] = useState(defaultBgColor || "#FFFFFF");
  const [includeLabel, setIncludeLabel] = useState(true);
  const [includeLogo, setIncludeLogo] = useState(defaultIncludeLogo);

  const [generating, setGenerating] = useState(false);
  const [zipping, setZipping] = useState<string | null>(null);
  const [markingPrinted, setMarkingPrinted] = useState(false);
  const [generatedBatch, setGeneratedBatch] = useState<{
    batch_id: string;
    batch_code: string;
    generated_count: number;
    first_card_code: string;
    last_card_code: string;
  } | null>(null);
  const [generatedCards, setGeneratedCards] = useState<Card[]>([]);

  const sampleCardCode = `${(prefix || "NFC").toUpperCase().replace(/[^A-Z0-9]/g, "") || "NFC"}-000001`;
  const sampleUrl = `${appDomain.replace(/\/+$/, "")}/c/${sampleCardCode}`;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/cards/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_name: batchName,
          quantity,
          card_type: cardType,
          prefix,
          notes,
          fg_color: fgColor,
          bg_color: bgColor,
          include_label: includeLabel,
          include_logo: includeLogo,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to generate QR cards");
        return;
      }

      setGeneratedBatch(data.batch);
      setGeneratedCards(data.cards ?? []);
      toast.success(
        `Generated ${data.batch.generated_count} cards (${data.batch.first_card_code} – ${data.batch.last_card_code})`
      );
    } catch {
      toast.error("Network error while generating cards");
    } finally {
      setGenerating(false);
    }
  }

  async function handleBulkZip() {
    if (generatedCards.length === 0) return;
    setZipping("Preparing...");
    try {
      await exportBulkQrZip(
        generatedCards,
        {
          fgColor,
          bgColor,
          includeLogo,
          includeLabel,
        },
        `${generatedBatch?.batch_code || "nfc-cards"}.zip`,
        (done, total) => setZipping(`${done}/${total}`)
      );
      toast.success("ZIP bundle downloaded");
    } catch {
      toast.error("Failed to create ZIP export");
    } finally {
      setZipping(null);
    }
  }

  async function handleMarkBatchPrinted() {
    if (generatedCards.length === 0) return;
    setMarkingPrinted(true);
    try {
      const res = await fetch("/api/admin/cards/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardIds: generatedCards.map((c) => c.id),
          status: "printed",
          markPrinted: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to update printed status");
        return;
      }
      setGeneratedCards((prev) =>
        prev.map((c) => ({ ...c, status: "printed", is_printed: true }))
      );
      toast.success("Marked all cards in this batch as Printed");
    } catch {
      toast.error("Failed to mark printed");
    } finally {
      setMarkingPrinted(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            QR Code Generator
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate single or bulk dynamic QR cards mapped permanently to{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              /c/[cardId]
            </code>
            .
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/admin/batches">View All Batches</Link>
        </Button>
      </div>

      {/* Configuration Form + Live Preview */}
      <div className="no-print grid gap-6 lg:grid-cols-12">
        <UiCard className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Batch & QR Configuration</CardTitle>
            <CardDescription>
              Every QR code encodes its permanent NFC Code redirect URL—never the
              customer&apos;s final URL.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="batchName">Batch Name</Label>
                  <Input
                    id="batchName"
                    required
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cardType">Default Card Type</Label>
                  <Select
                    id="cardType"
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value as CardType)}
                  >
                    {Object.entries(CARD_TYPE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Quantity (Single or Bulk up to 1,000)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_QUANTITIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantity(q)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        quantity === q
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {q === 1 ? "Single (1)" : `${q} Cards`}
                    </button>
                  ))}
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))
                    }
                    className="w-28"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prefix">Card ID Prefix</Label>
                  <Input
                    id="prefix"
                    maxLength={12}
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fgColor">QR Foreground</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="fgColor"
                      type="color"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                    <Input
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bgColor">QR Background</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="bgColor"
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                    <Input
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-800">
                      Print Card ID Label
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Adds e.g. {sampleCardCode} below PNG
                    </p>
                  </div>
                  <Switch
                    checked={includeLabel}
                    onCheckedChange={setIncludeLabel}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-800">
                      Center NFC Emblem
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Uses High (H) QR error correction
                    </p>
                  </div>
                  <Switch
                    checked={includeLogo}
                    onCheckedChange={setIncludeLogo}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes">Production Notes (optional)</Label>
                <Textarea
                  id="notes"
                  rows={2}
                  placeholder="PVC matte black finish, batch for restaurant table stands..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <Button type="submit" size="lg" disabled={generating} className="w-full">
                <QrCode className="h-4 w-4" />
                {generating
                  ? `Generating ${quantity} Card(s)...`
                  : `Generate ${quantity} Dynamic QR Card${quantity > 1 ? "s" : ""}`}
              </Button>
            </form>
          </CardContent>
        </UiCard>

        {/* Live QR Preview */}
        <UiCard className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Live Print Preview</CardTitle>
            <CardDescription>
              Preview of how each serialized card QR will render
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-6 text-center">
            <QrPreview
              url={sampleUrl}
              cardCode={sampleCardCode}
              sizeClass="h-52 w-52"
              options={{
                fgColor,
                bgColor,
                includeLabel,
                includeLogo,
              }}
            />
            <div className="mt-4 space-y-1">
              <p className="font-mono text-sm font-semibold text-slate-900">
                {sampleCardCode}
              </p>
              <p className="break-all font-mono text-[11px] text-slate-500">
                {sampleUrl}
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-800">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                Permanent URL remains unchanged forever—even when customers
                update destinations.
              </span>
            </div>
          </CardContent>
        </UiCard>
      </div>

      {/* Generated Results & Printable Production Sheet */}
      {generatedBatch && generatedCards.length > 0 && (
        <div className="space-y-4">
          <UiCard className="no-print border-emerald-200 bg-emerald-50/40">
            <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    Batch {generatedBatch.batch_code} Ready (
                    {generatedBatch.generated_count} cards)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Range:{" "}
                    <span className="font-mono font-medium">
                      {generatedBatch.first_card_code}
                    </span>{" "}
                    →{" "}
                    <span className="font-mono font-medium">
                      {generatedBatch.last_card_code}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    exportCardsCsv(
                      generatedCards,
                      `${generatedBatch.batch_code}.csv`
                    )
                  }
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkZip}
                  disabled={!!zipping}
                >
                  <Archive className="h-4 w-4" />
                  {zipping ? `Packing ${zipping}` : "Download ZIP (PNG + SVG)"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4" />
                  Print Sheet
                </Button>
                <Button
                  size="sm"
                  onClick={handleMarkBatchPrinted}
                  disabled={markingPrinted}
                >
                  {markingPrinted ? "Updating..." : "Mark Batch Printed"}
                </Button>
              </div>
            </CardContent>
          </UiCard>

          {/* Printable Production Sheet Grid */}
          <div className="print-sheet-grid grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {generatedCards.slice(0, 120).map((card) => (
              <div
                key={card.id}
                className="print-card-cell flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs"
              >
                <QrPreview
                  url={card.permanent_url}
                  cardCode={card.card_code}
                  sizeClass="h-36 w-36"
                  options={{
                    fgColor,
                    bgColor,
                    includeLogo,
                    includeLabel: false,
                  }}
                />
                <p className="mt-2.5 font-mono text-sm font-semibold text-slate-950">
                  {card.card_code}
                </p>
                <p className="mt-0.5 line-clamp-1 font-mono text-[10px] text-slate-400">
                  {card.permanent_url}
                </p>

                <div className="no-print mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  <Badge variant={card.is_printed ? "success" : "secondary"}>
                    {card.status}
                  </Badge>
                </div>

                <div className="no-print mt-3 flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadQrPng(card.card_code, card.permanent_url, {
                        fgColor,
                        bgColor,
                        includeLogo,
                        includeLabel,
                      })
                    }
                  >
                    <Download className="h-3 w-3" />
                    PNG
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadQrSvg(card.card_code, card.permanent_url, {
                        fgColor,
                        bgColor,
                        includeLogo,
                      })
                    }
                  >
                    SVG
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/admin/cards/${card.id}`}>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {generatedCards.length > 120 && (
            <p className="no-print rounded-lg border border-slate-200 bg-white p-3 text-center text-xs text-slate-600">
              Showing the first 120 cards in browser preview. Use{" "}
              <strong>Download ZIP</strong> or <strong>Export CSV</strong> above to
              access all {generatedCards.length} cards.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
