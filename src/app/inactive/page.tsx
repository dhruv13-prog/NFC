import Link from "next/link";
import { ShieldOff, ArrowLeft } from "lucide-react";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";

export default function InactiveCardPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center">
      <NfcLogo size="md" />
      <div className="mt-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldOff className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-slate-950">
          This NFC Code card is currently inactive
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          The owner or administrator has paused, deactivated, or archived this
          smart card. If you are the business owner, please contact your NFC
          Code administrator to reactivate it.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Go Home
            </Link>
          </Button>
          <Button asChild>
            <Link href="/login">Admin Sign In</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
