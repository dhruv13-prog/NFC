import Link from "next/link";
import { QrCode, ArrowLeft } from "lucide-react";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";

export default function Custom404Page() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center">
      <NfcLogo size="md" />
      <div className="mt-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          <QrCode className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-indigo-600">
          404 — Not Found
        </p>
        <h1 className="mt-1 text-xl font-semibold text-slate-950">
          Card or Page Not Found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          We could not find a registered NFC Code card or page matching this
          identifier. Double-check the Card ID and try again.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Return to NFC Code
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
