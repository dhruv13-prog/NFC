"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  QrCode,
  Layers,
  CreditCard,
  Users,
  PanelsTopLeft,
  BarChart3,
  ShoppingBag,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "QR & NFC Inventory",
    items: [
      {
        label: "Cards Inventory",
        href: "/admin/cards",
        icon: CreditCard,
        matchPrefix: "/admin/cards",
      },
      {
        label: "QR Generator",
        href: "/admin/cards/generate",
        icon: QrCode,
      },
      { label: "Card Batches", href: "/admin/batches", icon: Layers },
    ],
  },
  {
    title: "Customers & Experiences",
    items: [
      {
        label: "Customers CRM",
        href: "/admin/customers",
        icon: Users,
        matchPrefix: "/admin/customers",
      },
      {
        label: "Landing Pages",
        href: "/admin/landing-pages",
        icon: PanelsTopLeft,
      },
    ],
  },
  {
    title: "Commerce & System",
    items: [
      {
        label: "Orders & Sales",
        href: "/admin/orders",
        icon: ShoppingBag,
        matchPrefix: "/admin/orders",
      },
      { label: "Invoices", href: "/admin/invoices", icon: FileText },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

interface AdminShellProps {
  profile: Profile;
  platformName?: string;
  children: React.ReactNode;
}

export function AdminShell({
  profile,
  platformName = "NFC Code",
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isActive = (item: NavItem) => {
    if (item.href === "/admin/cards/generate") {
      return pathname === "/admin/cards/generate";
    }
    if (item.href === "/admin/cards") {
      return (
        pathname === "/admin/cards" ||
        (pathname.startsWith("/admin/cards/") &&
          pathname !== "/admin/cards/generate")
      );
    }
    if (item.matchPrefix) {
      return pathname.startsWith(item.matchPrefix);
    }
    return pathname === item.href;
  };

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("Signed out safely");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
      setSigningOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-2">
            <NfcLogo size="sm" subtitle="Platform Admin" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pt-4">
          <Button asChild className="w-full justify-start" size="sm">
            <Link href="/admin/cards/generate">
              <Plus className="h-4 w-4" />
              Generate QR Batch
            </Link>
          </Button>
        </div>

        <nav className="mt-4 space-y-5 px-3 pb-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-indigo-50/90 text-indigo-700"
                          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-indigo-600" : "text-slate-400"
                        )}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
            {(profile.full_name || "A").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">
              {profile.full_name}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {profile.email}
            </p>
          </div>
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-emerald-600"
            aria-label="Verified Admin"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 justify-start text-xs text-slate-600"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <LogOut className="h-3.5 w-3.5" />
            {signingOut ? "Signing out..." : "Sign out"}
          </Button>
          <Button variant="ghost" size="icon" asChild title="Public site">
            <Link href="/" target="_blank">
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-slate-500">
              {platformName} Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/cards">Inventory</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/orders">New Order</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-7">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
