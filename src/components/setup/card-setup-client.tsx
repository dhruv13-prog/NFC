"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Lock,
  CheckCircle2,
  QrCode,
  ArrowRight,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card as UiCard, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CARD_STATUS_META, CARD_TYPE_LABELS } from "@/lib/utils";
import type { CardStatus, CardType, Customer, LandingPage } from "@/types/database";

interface CardSetupClientProps {
  card: {
    id: string;
    card_code: string;
    status: CardStatus;
    card_type: CardType;
    permanent_url: string;
  };
  isAdminAuthorized: boolean;
  hasValidTokenFromQuery: boolean;
  initialToken: string;
  customers: Pick<Customer, "id" | "business_name" | "customer_name">[];
  landingPages: Pick<LandingPage, "id" | "slug" | "title" | "business_name">[];
}

export function CardSetupClient({
  card,
  isAdminAuthorized,
  hasValidTokenFromQuery,
  initialToken,
  customers,
  landingPages,
}: CardSetupClientProps) {
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [tokenUnlocked, setTokenUnlocked] = useState(hasValidTokenFromQuery);
  const isAuthorized = isAdminAuthorized || tokenUnlocked;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [cardType, setCardType] = useState<CardType>(card.card_type);
  const [customerId, setCustomerId] = useState("");
  const [destinationType, setDestinationType] = useState<
    "external_url" | "landing_page"
  >("external_url");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [landingPageId, setLandingPageId] = useState("");
  const [requireConfirmation, setRequireConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activatedSuccess, setActivatedSuccess] = useState(false);

  const statusMeta = CARD_STATUS_META[card.status];

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const selectedLanding = landingPages.find((l) => l.id === landingPageId);

  const previewTarget =
    destinationType === "external_url"
      ? destinationUrl.trim()
      : selectedLanding
      ? `/p/${selectedLanding.slug}`
      : "";

  async function handleActivate() {
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/setup/${encodeURIComponent(card.card_code)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            card_type: cardType,
            customer_id: customerId || null,
            destination_type: destinationType,
            destination_url:
              destinationType === "external_url" ? destinationUrl.trim() : null,
            landing_page_id:
              destinationType === "landing_page" ? landingPageId : null,
            require_confirmation: requireConfirmation,
            activate_now: true,
            activation_token: tokenInput || null,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Activation failed");
        return;
      }

      setActivatedSuccess(true);
      toast.success(`Card ${card.card_code} is now active!`);
    } catch {
      toast.error("Network error during activation");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50/70 via-slate-50 to-white px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <NfcLogo size="md" />
          <Badge variant="outline" className="font-mono text-xs">
            {card.card_code}
          </Badge>
        </div>

        {/* Card Identity Summary */}
        <UiCard>
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-mono text-lg font-semibold text-slate-950">
                    {card.card_code}
                  </h1>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Type: {CARD_TYPE_LABELS[card.card_type]} · Permanent QR & NFC
                  Smart Card
                </p>
              </div>
            </div>
            {isAdminAuthorized && (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/cards/${card.id}`}>Open in Admin</Link>
              </Button>
            )}
          </CardContent>
        </UiCard>

        {activatedSuccess ? (
          <UiCard className="border-emerald-200 bg-white">
            <CardContent className="p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-xl font-semibold text-slate-950">
                {card.card_code} Activated!
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Scanning the QR code or tapping this NFC card now routes visitors
                directly to{" "}
                <strong className="break-all text-slate-900">
                  {previewTarget}
                </strong>
                .
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link href={`/c/${card.card_code}`}>
                    Test Live Redirect
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
                {isAdminAuthorized && (
                  <Button variant="outline" asChild>
                    <Link href="/admin/cards">Back to Inventory</Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </UiCard>
        ) : !isAuthorized ? (
          <UiCard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-indigo-600" />
                Card Ready for Setup & Activation
              </CardTitle>
              <CardDescription>
                This physical card has not been configured yet. For security,
                scanning a QR code alone never grants editing permissions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-900">
                  Activation Instructions:
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>
                    Sign in with your NFC Code administrator account to configure
                    and activate this card.
                  </li>
                  <li>
                    Or enter a single-use activation token issued by your NFC Code
                    administrator.
                  </li>
                </ol>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild className="flex-1">
                  <Link
                    href={`/login?redirectTo=${encodeURIComponent(`/setup/${card.card_code}`)}`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Sign in as Administrator
                  </Link>
                </Button>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <Label htmlFor="activationToken">
                  Have a One-Time Activation Token?
                </Label>
                <div className="mt-1.5 flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      id="activationToken"
                      placeholder="Paste one-time token..."
                      className="pl-9 font-mono text-xs"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!tokenInput.trim()) {
                        toast.error("Enter a token first");
                        return;
                      }
                      setTokenUnlocked(true);
                    }}
                  >
                    Continue
                  </Button>
                </div>
              </div>
            </CardContent>
          </UiCard>
        ) : (
          <UiCard>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Configure & Activate {card.card_code}
                  </CardTitle>
                  <CardDescription>
                    Step {step} of 3 —{" "}
                    {step === 1
                      ? "Card Type & Business Customer"
                      : step === 2
                      ? "Assign Destination URL"
                      : "Preview & Confirm Activation"}
                  </CardDescription>
                </div>
                <Badge variant="success">
                  {isAdminAuthorized ? "Admin Verified" : "Token Mode"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {step === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>1. Select Card Type</Label>
                    <Select
                      value={cardType}
                      onChange={(e) => setCardType(e.target.value as CardType)}
                    >
                      {Object.entries(CARD_TYPE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {isAdminAuthorized && (
                    <div className="space-y-1.5">
                      <Label>2. Assign Business Customer (optional)</Label>
                      <Select
                        value={customerId}
                        onChange={(e) => setCustomerId(e.target.value)}
                      >
                        <option value="">— Leave Unassigned —</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.business_name} ({c.customer_name})
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <Button onClick={() => setStep(2)}>
                      Next: Destination
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>3. Choose Destination Target</Label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setDestinationType("external_url")}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          destinationType === "external_url"
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        External URL
                      </button>
                      {landingPages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDestinationType("landing_page")}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                            destinationType === "landing_page"
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          Smart Landing Page
                        </button>
                      )}
                    </div>
                  </div>

                  {destinationType === "external_url" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="setupDestUrl">Destination URL</Label>
                      <Input
                        id="setupDestUrl"
                        type="url"
                        placeholder="https://g.page/r/business-review-link"
                        value={destinationUrl}
                        onChange={(e) => setDestinationUrl(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="setupLp">Select Landing Page</Label>
                      <Select
                        id="setupLp"
                        value={landingPageId}
                        onChange={(e) => setLandingPageId(e.target.value)}
                      >
                        <option value="">Choose landing page...</option>
                        {landingPages.map((lp) => (
                          <option key={lp.id} value={lp.id}>
                            {lp.business_name} (/p/{lp.slug})
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-medium text-slate-800">
                        Confirm redirect interstitial
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Optional verification prompt before leaving NFC Code
                      </p>
                    </div>
                    <Switch
                      checked={requireConfirmation}
                      onCheckedChange={setRequireConfirmation}
                    />
                  </div>

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep(1)}>
                      Back
                    </Button>
                    <Button
                      onClick={() => {
                        if (!previewTarget) {
                          toast.error("Please enter or select a destination");
                          return;
                        }
                        setStep(3);
                      }}
                    >
                      Next: Preview & Confirm
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Card ID:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {card.card_code}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Card Type:</span>
                      <span className="font-medium text-slate-900">
                        {CARD_TYPE_LABELS[cardType]}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Customer:</span>
                      <span className="font-medium text-slate-900">
                        {selectedCustomer?.business_name || "Unassigned"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500 shrink-0">Destination:</span>
                      <span className="break-all text-right font-mono font-medium text-indigo-700">
                        {previewTarget}
                      </span>
                    </div>
                  </div>

                  {previewTarget.startsWith("http") && (
                    <div className="flex justify-end">
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={previewTarget}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Preview Destination URL
                        </a>
                      </Button>
                    </div>
                  )}

                  <div className="flex justify-between pt-2">
                    <Button variant="outline" onClick={() => setStep(2)}>
                      Back
                    </Button>
                    <Button onClick={handleActivate} disabled={submitting}>
                      <CheckCircle2 className="h-4 w-4" />
                      {submitting ? "Activating..." : "Confirm & Activate Card"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </UiCard>
        )}
      </div>
    </div>
  );
}
