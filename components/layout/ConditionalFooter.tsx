"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/layout/Footer";

// Routes that intentionally have no footer today (auth, checkout, etc.).
const HIDE_FOOTER_EXACT = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/site-access",
  "/cart",
  "/coming-soon",
]);

const HIDE_FOOTER_PREFIXES = ["/checkout", "/partner-registration/idin"];

function shouldHideFooter(pathname: string): boolean {
  // Normalize trailing slash so /cart/ matches /cart
  const path = pathname.replace(/\/+$/, "") || "/";

  if (HIDE_FOOTER_EXACT.has(path)) return true;

  return HIDE_FOOTER_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

export default function ConditionalFooter() {
  const pathname = usePathname() || "/";

  if (shouldHideFooter(pathname)) return null;

  return <Footer />;
}
