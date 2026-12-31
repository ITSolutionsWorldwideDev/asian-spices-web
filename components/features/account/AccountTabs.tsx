// components/layout/account/AccountTabs.tsx

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, MapPin, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/account/profile", label: "Profile", icon: User },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/orders", label: "Orders", icon: Package },
];

export default function AccountTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Account sections"
      className="lg:hidden grid grid-cols-3 gap-2 bg-white border border-gray-200 rounded-xl p-2 mb-6 shadow-sm"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-xs font-semibold px-2 py-2.5 rounded-lg transition",
              active
                ? "bg-orange-500 text-white shadow-sm hover:bg-orange-600"
                : "bg-gray-50 text-gray-700 hover:bg-gray-100 hover:text-gray-900"
            )}
          > 
            <Icon
              size={18}
              className={active ? "text-white" : "text-gray-700"}
              aria-hidden="true"
            />
            <span className={active ? "text-white" : "text-gray-700"}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}