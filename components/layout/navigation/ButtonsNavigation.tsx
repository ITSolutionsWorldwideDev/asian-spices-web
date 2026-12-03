"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState } from "react";
import { CircleUserRound } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

const ButtonsNavigation = () => {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const clearCart = useCartStore((s) => s.clearCart);

  const handleLogout = () => {
    clearCart(false); 
        signOut({ callbackUrl: "/" });
  };

  // While session is loading (and when JS is off), show Login so the button
  // is always in the HTML — otherwise SSR only renders an empty spacer.
  const showLogin = status === "loading" || !session;

  return (
    <div className="notranslate shrink-0" translate="no">
      {showLogin ? (
        <Link
          href="/login"
          className="flex max-w-[6.5rem] items-center gap-1.5 rounded-full border-2 border-orange-500 px-3 py-1.5 text-sm font-semibold text-gray-800 transition hover:bg-orange-50"
        >
          <CircleUserRound className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">Login</span>
        </Link>
      ) : (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="flex max-w-[6.5rem] items-center gap-1.5 rounded-full border-2 border-orange-500 px-3 py-1.5 text-sm font-semibold text-gray-800 transition hover:bg-orange-50"
          >
            <CircleUserRound className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Account</span>
          </button>

          {open && (
            <div className="absolute right-0 top-full z-[1000] mt-2 w-44 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
              <Link
                href="/account"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                onClick={() => setOpen(false)}
              >
                My Account
              </Link>
              <Link
                href="/account/orders"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                onClick={() => setOpen(false)}
              >
                Orders
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-gray-50"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ButtonsNavigation;
