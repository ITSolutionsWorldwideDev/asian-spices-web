"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Home,
  LayoutGrid,
  Heart,
  ShoppingCart,
  Headphones,
  BookOpen,
  CircleUserRound,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useSession, signOut } from "next-auth/react";
import { useCartStore } from "@/store/useCartStore";
import { useCartLineCount } from "@/components/features/cart/useCartBundleGroups";
import { useProductCategoriesQuery } from "@/tanstack-queries/product_categories";
import type { ShopCategory } from "@/types/categories";
import UpperSelection from "./UpperSelection";

/** Healthy Living nav — shared between desktop mega menu and mobile drawer */
const HEALTHY_LIVING_SECTIONS = [
  {
    heading: "Health Benefits",
    description: "Natural wellness guide.",
    image: "/assets/healtyliving/supports-immunity.png",
    category: [
      { name: "Sleep & Stress Relief", href: "healthyliving/sleep-stress-relief" },
      { name: "Immune Support", href: "healthyliving/immune-support" },
      { name: "Digestion & Gut Health", href: "healthyliving/digestion-gut-health" },
      { name: "Joint, Skin & Hair Health", href: "healthyliving/joint-skin-hair-health" },
      { name: "Grandma's Kitchen Remedies", href: "healthyliving/grandmas-kitchen-remedies" },
    ],
  },
  {
    heading: "Herbal Food Supplements",
    description: "Capsules, powders & teas.",
    image: "/assets/healtyliving/capsules.png",
    category: [
      { name: "Capsules", href: "healthyliving/capsules" },
      { name: "Powders", href: "healthyliving/powders" },
      { name: "Teas", href: "healthyliving/teas" },
    ],
  },
  {
    heading: "Herbal Skin Products",
    description: "Face oils, creams & cleansers.",
    image: "/assets/healtyliving/face-oils.png",
    category: [
      { name: "Face oils", href: "healthyliving/face-oils" },
      { name: "Creams", href: "healthyliving/creams" },
      { name: "Cleansers", href: "healthyliving/cleansers" },
    ],
  },
  {
    heading: "Herbal Hair Products",
    description: "Hair oils, shampoos & masks.",
    image: "/assets/healtyliving/hair-oils.png",
    category: [
      { name: "Hair oils", href: "healthyliving/hair-oils" },
      { name: "Shampoos", href: "healthyliving/shampoos" },
      { name: "Hair masks", href: "healthyliving/hair-masks" },
    ],
  },
  {
    heading: "Herbal Weight Loss",
    description: "Natural metabolic support.",
    image: "/assets/healtyliving/enhances-energy-levels.png",
    category: [
      { name: "Weight Loss", href: "healthyliving/weight-loss" },
    ],
  },
];

interface NavCategoryItem {
  name: string;
  href: string;
}

interface NavChildren {
  name?: string;
  image?: string;
  href?: string;
  heading?: string;
  category?: NavCategoryItem[];
}

interface NavLink {
  name: string;
  hreflink?: string;
  children?: NavChildren[];
}

interface ResponsiveNavigationProps {
  mobileOnly?: boolean;
  initialShopCategories?: ShopCategory[];
}

const navTriggerClass =
  "flex max-w-[8.5rem] items-center px-2 py-1.5 text-sm font-semibold transition-colors duration-200 xl:max-w-[11rem]";

const ResponsiveNavigation = ({
  mobileOnly = false,
  initialShopCategories = [],
}: ResponsiveNavigationProps) => {
  const [activeLink, setActiveLink] = useState<string>("");
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [mobileMenu, setMobileMenu] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const { data: shopCategories = [], isPending: shopCategoriesLoading } =
    useProductCategoriesQuery(initialShopCategories);
  const [activeShopCategory, setActiveShopCategory] = useState(0);

  const shopCategoryChildren = useMemo<NavChildren[]>(
    () =>
      shopCategories.map((cat) => ({
        heading: cat.name,
        category: [
          { name: "View all", href: cat.slug },
          ...(cat.subcategories || []).map((sub) => ({
            name: sub.name,
            href: `${cat.slug}/${sub.slug}`,
          })),
        ],
      })),
    [shopCategories],
  );
  const [mounted, setMounted] = useState(false);

  const { data: session } = useSession();
  const itemInCart = useCartLineCount();
  const clearCart = useCartStore((s) => s.clearCart);

  const handleClick = (name: string) => {
    if (activeLink === name && isMenuOpen) {
      setIsMenuOpen(false);
      setActiveLink("");
    } else {
      setActiveLink(name);
      setIsMenuOpen(true);
    }
  };

  useEffect(() => {
    document.body.style.overflow = mobileMenu ? "hidden" : "auto";
  }, [mobileMenu]);

  useEffect(() => {
    setMounted(true);
  }, []);

 const navLinks: NavLink[] = useMemo(
    () => [
      {
        name: "Shop by Category",
        hreflink: "#",
        children: shopCategoryChildren,
      },
      {
        name: "Healthy Living",
        hreflink: "#",
        children: HEALTHY_LIVING_SECTIONS.map(({ heading, category }) => ({
          heading,
          category,
        })),
      },
      { name: "Authentic Asian Recipes", hreflink: "recipes" },
    ],
    [shopCategoryChildren],
  );

  const activeDropdownLink = navLinks.find(
     (link) => link.children && activeLink === link.name && isMenuOpen,
  );

  const selectedShopCategory =
    shopCategoryChildren[activeShopCategory] || shopCategoryChildren[0];
  const shopSubcategories =
    selectedShopCategory?.category?.filter((item) => item.name !== "View all") || [];
  const shopViewAllHref =
    selectedShopCategory?.category?.find((item) => item.name === "View all")?.href ||
    "products";

  const closeMegaMenu = () => {
    setIsMenuOpen(false);
    setActiveLink("");
  };

  const megaMenu =
    mounted &&
    activeDropdownLink?.children &&
    createPortal(
      <div
        className="hidden nav:block"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          top: "5.5rem",
          bottom: 0,
          zIndex: 999998,
        }}
        role="presentation"
      >
        <div className="absolute inset-0" onClick={closeMegaMenu} />
        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-4 sm:px-6">
          <div className="pointer-events-auto w-full max-w-4xl">
            <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xl shadow-stone-200/50">
              {/* Shop by Category: left categories / right subcategories */}
              {activeDropdownLink.name === "Shop by Category" ? (
                shopCategoriesLoading ? (
                  <p className="p-6 text-sm text-gray-500">Loading categories...</p>
                ) : (
                  <>
                    <div className="flex h-[20rem]">
                      {/* Left: categories */}
                      <aside className="flex w-[15.5rem] shrink-0 flex-col border-r border-stone-200/80 bg-[#faf8f5]">
                        <p className="px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
                          Categories
                        </p>
                        <div className="flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-3">
                          {shopCategoryChildren.map((section, index) => {
                            const isActive = activeShopCategory === index;
                            const categoryHref =
                              section.category?.find((item) => item.name === "View all")
                                ?.href || "products";
                            return (
                              <Link
                                key={index}
                                href={`/${categoryHref}`}
                                onMouseEnter={() => setActiveShopCategory(index)}
                                onClick={closeMegaMenu}
                                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all duration-150 ${
                                  isActive
                                    ? "bg-white text-stone-900 shadow-sm ring-1 ring-orange-200/70"
                                    : "text-stone-600 hover:bg-white/80 hover:text-stone-900"
                                }`}
                              >
                                <span
                                  className={`truncate text-[13px] ${
                                    isActive ? "font-semibold" : "font-medium"
                                  }`}
                                >
                                  {section.heading}
                                </span>
                                <ChevronRight
                                  className={`h-3.5 w-3.5 shrink-0 transition ${
                                    isActive
                                      ? "text-orange-500"
                                      : "text-stone-300 group-hover:text-stone-400"
                                  }`}
                                />
                              </Link>
                            );
                          })}
                        </div>
                      </aside>

                      {/* Right: subcategories */}
                      <div className="flex flex-1 flex-col overflow-hidden bg-white">
                        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-6 py-3.5">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
                              Subcategories
                            </p>
                            <h3 className="mt-0.5 text-[15px] font-semibold text-stone-900">
                              {selectedShopCategory?.heading || "Category"}
                            </h3>
                          </div>
                          <Link
                            href={`/${shopViewAllHref}`}
                            onClick={closeMegaMenu}
                            className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-100"
                          >
                            View all
                          </Link>
                        </div>

                        <div className="flex-1 overflow-y-auto px-5 py-4">
                          {shopSubcategories.length === 0 ? (
                            <div className="flex h-full items-center justify-center">
                              <p className="text-sm text-stone-400">No subcategories yet</p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
                              {shopSubcategories.map((item, i) => (
                                <Link
                                  key={`${item.href}-${i}`}
                                  href={`/${item.href}`}
                                  onClick={closeMegaMenu}
                                  className="rounded-xl border border-transparent px-3 py-2.5 text-[13px] font-medium text-stone-600 transition hover:border-orange-100 hover:bg-orange-50/60 hover:text-orange-700"
                                >
                                  {item.name}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-stone-100 bg-[#fff7ed] px-6 py-3">
                      <Link
                        href="/products"
                        onClick={closeMegaMenu}
                        className="text-sm font-semibold text-orange-600 transition hover:text-orange-700"
                      >
                        View All Products →
                      </Link>
                    </div>
                  </>
                )
              ) : (
                /* Healthy Living (and others): keep existing columns */
                <>
                  <div
                    className={`grid gap-8 p-6 ${
                      activeDropdownLink.children.length >= 5
                        ? "grid-cols-5"
                        : activeDropdownLink.children.length >= 4
                          ? "grid-cols-4"
                          : "grid-cols-3"
                    }`}
                  >
                    {activeDropdownLink.children.map((section, index) => (
                      <div key={index}>
                        <h3 className="mb-3 font-semibold text-gray-800">{section.heading}</h3>
                        <ul className="max-h-64 space-y-2 overflow-y-auto text-sm text-gray-600">
                          {section.category?.map((item, i) => (
                            <li key={`${item.href}-${i}`}>
                              <Link
                                href={`/${item.href}`}
                                className="hover:text-black"
                                onClick={closeMegaMenu}
                              >
                                {item.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  {/* <div className="rounded-b-xl bg-orange-100 px-6 py-4">
                    <Link
                      href="/healthyliving/supports-immunity"
                      onClick={closeMegaMenu}
                      className="font-medium text-orange-600 hover:underline"
                    >
                      View All {activeDropdownLink.name} Products →
                    </Link>
                  </div> */}
                </>
              )}
            </div>
          </div>
        </div>
      </div>,
      document.body,
    );

  // ── Mobile-only: white drawer matching design (existing options only) ──
  if (mobileOnly) {
    const [expandedShopCategory, setExpandedShopCategory] = useState<number | null>(null);

    const closeMobileMenu = () => {
      setMobileMenu(false);
      setActiveLink("");
      setActiveSection(null);
      setExpandedShopCategory(null);
    };

    const openMenu = () => {
      setMobileMenu(true);
      // Match screenshot: Healthy Living open by default
      setActiveLink("Healthy Living");
    };

    const shopExpanded = activeLink === "Shop by Category";
    const healthyExpanded = activeLink === "Healthy Living";

    const linkRow =
      "flex w-full items-center gap-3.5 border-b border-gray-100 px-5 py-3 text-left transition active:bg-gray-50";

    const hamburgerClass =
      "relative z-50 flex h-11 w-11 shrink-0 cursor-pointer list-none items-center justify-center rounded-full border border-gray-200 bg-white text-gray-800 shadow-sm transition marker:content-none hover:bg-gray-50 focus:outline-none active:scale-95 [&::-webkit-details-marker]:hidden group-open:fixed group-open:right-5 group-open:top-3.5 group-open:z-[1000002]";

    // No-JS drawer body — same links as the JS portal menu
    const noJsMobileNav = (
      <nav
        className="fixed inset-x-0 top-0 z-[1000001] max-h-[94vh] overflow-y-auto rounded-b-2xl bg-white shadow-xl nav:hidden"
        aria-label="Mobile menu"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-3.5">
          <span className="text-[1.125rem] font-bold text-[#1c2b22]">Asian Spices</span>
          {/* Spacer so title doesn't sit under the fixed close (summary) button */}
          <span className="h-10 w-10 shrink-0" aria-hidden />
        </div>

        <div className="border-t border-gray-100">
          <a href="/" className={linkRow}>
            <Home className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">Home</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>

          <details className="border-b border-gray-100">
            <summary className={`${linkRow} cursor-pointer list-none marker:content-none [&::-webkit-details-marker]:hidden`}>
              <LayoutGrid className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
              <span className="flex-1 text-[15px] font-normal text-gray-900">
                Shop By Categories
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" strokeWidth={2} />
            </summary>
            <div className="bg-white">
              {shopCategoryChildren.map((child, ind) => {
                const viewAllItem = child.category?.find((item) => item.name === "View all");
                const specificSubcategories =
                  child.category?.filter((item) => item.name !== "View all") || [];
                const categoryHref = `/${viewAllItem?.href || "products"}`;

                // No subs: plain link. With subs: nested details (works without JS).
                if (specificSubcategories.length === 0) {
                  return (
                    <a
                      key={ind}
                      href={categoryHref}
                      className="block border-b border-gray-50 px-5 py-3 text-[14px] font-medium text-gray-800 last:border-b-0"
                    >
                      {child.heading}
                    </a>
                  );
                }

                return (
                  <details key={ind} className="border-b border-gray-50 last:border-b-0">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
                      {/* Category name links even with JS off; chevron still expands subs */}
                      <a
                        href={categoryHref}
                        className="flex-1 text-[14px] font-medium text-gray-800"
                      >
                        {child.heading}
                      </a>
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    </summary>
                    <div className="space-y-0.5 border-t border-gray-100/70 bg-gray-50/80 py-1.5 pl-6 pr-4">
                      <a
                        href={categoryHref}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-semibold text-amber-700"
                      >
                        <span>View all {child.heading}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </a>
                      {specificSubcategories.map((sub, sIdx) => (
                        <a
                          key={sIdx}
                          href={`/${sub.href}`}
                          className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] text-gray-600"
                        >
                          <span>{sub.name}</span>
                          <ChevronRight className="h-3 w-3 text-gray-400" />
                        </a>
                      ))}
                    </div>
                  </details>
                );
              })}
            </div>
          </details>

          <details className="border-b border-gray-100" open>
            <summary className="flex w-full cursor-pointer list-none items-center gap-3.5 border-b border-gray-100 px-5 py-3 text-left marker:content-none [&::-webkit-details-marker]:hidden">
              <span className="flex-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-gray-400">
                Healthy Living
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" strokeWidth={2} />
            </summary>
            <div>
              {HEALTHY_LIVING_SECTIONS.map((section) => (
                <details
                  key={section.heading}
                  className="border-b border-gray-100 last:border-b-0"
                >
                  <summary className="flex w-full cursor-pointer list-none items-center gap-3.5 px-5 py-3 text-left marker:content-none [&::-webkit-details-marker]:hidden">
                    <div className="relative h-13 w-13 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                      <Image
                        src={section.image}
                        alt={section.heading}
                        fill
                        sizes="52px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold leading-snug text-gray-900">
                        {section.heading}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-gray-400">
                        {section.description}
                      </p>
                    </div>
                    <ChevronDown className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </summary>
                  <div className="bg-gray-50 pb-1">
                    {section.category.map((item) => (
                      <a
                        key={item.href}
                        href={`/${item.href}`}
                        className="flex items-center gap-3 px-5 py-2.5 pl-[5.25rem]"
                      >
                        <span className="flex-1 text-[13.5px] text-gray-700">{item.name}</span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-300" />
                      </a>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </details>

          <a href="/recipes" className={linkRow}>
            <BookOpen className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">
              Authentic Asian Recipes
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>
          <a href="/wishlist" className={linkRow}>
            <Heart className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">Wishlist</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>
          <a href="/cart" className={linkRow}>
            <ShoppingCart className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">Cart</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>
          <a href="/contact-us" className={linkRow}>
            <Headphones className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">Contact us</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>
          <a href="/login" className={linkRow}>
            <CircleUserRound className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
            <span className="flex-1 text-[15px] font-normal text-gray-900">Login</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
          </a>
        </div>
      </nav>
    );

    return (
      <div className="notranslate" translate="no">
        {/* details works with JS off; with JS, summary opens the same portal drawer */}
        <details className="group relative">
          <summary
            className={hamburgerClass}
            aria-label="Open menu"
            onClick={(e) => {
              e.preventDefault();
              openMenu();
            }}
          >
            <Menu
              className="h-5 w-5 text-gray-700 group-open:hidden sm:h-5.5 sm:w-5.5"
              strokeWidth={2}
            />
            <X
              className="hidden h-5 w-5 text-gray-800 group-open:block"
              strokeWidth={2}
            />
          </summary>
          {noJsMobileNav}
        </details>

        {mobileMenu &&
          createPortal(
            <div className="notranslate" translate="no">
              <div
                className="fixed inset-0 z-[1000000] bg-black/35 nav:hidden"
                onClick={closeMobileMenu}
                aria-hidden
              />

              <nav
                className="fixed inset-x-0 top-0 z-[1000001] max-h-[94vh] overflow-y-auto rounded-b-2xl bg-white shadow-xl nav:hidden"
                aria-label="Mobile menu"
              >
                {/* Header */}
                <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 py-3.5 border-b border-gray-100">
                  <span className="text-[1.125rem] font-bold text-[#1c2b22]">
                    Asian Spices
                  </span>
                  <button
                    type="button"
                    onClick={closeMobileMenu}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-800 transition hover:bg-gray-50 active:scale-95"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" strokeWidth={2} />
                  </button>
                </div>

                <div className="border-t border-gray-100">
                  {/* Home */}
                  <Link href="/" onClick={closeMobileMenu} className={linkRow}>
                    <Home className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">Home</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </Link>

                  {/* Shop By Categories — expandable categories & subcategories */}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLink(shopExpanded ? "Healthy Living" : "Shop by Category")
                    }
                    className={linkRow}
                  >
                    <LayoutGrid className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">
                      Shop By Categories
                    </span>
                    {shopExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 rotate-180 text-gray-400" strokeWidth={2} />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                    )}
                  </button>
                  {shopExpanded && (
                    <div className="border-b border-gray-100 bg-white">
                      {shopCategoriesLoading ? (
                        <p className="px-5 py-3 text-sm text-gray-400">Loading...</p>
                      ) : (
                        shopCategoryChildren.map((child, ind) => {
                          const subItems = child.category || [];
                          const viewAllItem = subItems.find((item) => item.name === "View all");
                          const specificSubcategories = subItems.filter((item) => item.name !== "View all");
                          const isCategoryOpen = expandedShopCategory === ind;

                          return (
                            <div key={ind} className="border-b border-gray-50 last:border-b-0">
                              <div className="flex items-center justify-between px-5 py-3 hover:bg-gray-50/80 transition">
                                <Link
                                  href={`/${viewAllItem?.href || "products"}`}
                                  onClick={closeMobileMenu}
                                  className="flex-1 text-[14px] font-medium text-gray-800 hover:text-black"
                                >
                                  {child.heading}
                                </Link>
                                {specificSubcategories.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandedShopCategory(isCategoryOpen ? null : ind)}
                                    className="p-1.5 -mr-1 text-gray-400 hover:text-gray-700 transition"
                                    aria-label={`Toggle ${child.heading} subcategories`}
                                  >
                                    <ChevronDown
                                      className={`h-4 w-4 transition-transform ${isCategoryOpen ? "rotate-180 text-amber-600" : ""}`}
                                    />
                                  </button>
                                )}
                              </div>

                              {isCategoryOpen && specificSubcategories.length > 0 && (
                                <div className="bg-gray-50/80 py-1.5 pl-6 pr-4 border-t border-gray-100/70 space-y-0.5">
                                  <Link
                                    href={`/${viewAllItem?.href || "products"}`}
                                    onClick={closeMobileMenu}
                                    className="flex items-center justify-between py-2 px-3 text-[13px] font-semibold text-amber-700 hover:text-amber-800 rounded-lg hover:bg-amber-50/60"
                                  >
                                    <span>View all {child.heading}</span>
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </Link>
                                  {specificSubcategories.map((sub, sIdx) => (
                                    <Link
                                      key={sIdx}
                                      href={`/${sub.href}`}
                                      onClick={closeMobileMenu}
                                      className="flex items-center justify-between py-2 px-3 text-[13px] text-gray-600 hover:text-black rounded-lg hover:bg-gray-100/80 transition"
                                    >
                                      <span>{sub.name}</span>
                                      <ChevronRight className="h-3 w-3 text-gray-400" />
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* HEALTHY LIVING — existing sections as cards */}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLink(healthyExpanded ? "" : "Healthy Living")
                    }
                    className="flex w-full items-center gap-3.5 border-b border-gray-100 px-5 py-3 text-left transition active:bg-gray-50"
                  >
                    <span className="flex-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-gray-400">
                      Healthy Living
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
                        healthyExpanded ? "rotate-180" : ""
                      }`}
                      strokeWidth={2}
                    />
                  </button>
                  {healthyExpanded && (
                    <div className="border-b border-gray-100">
                      {HEALTHY_LIVING_SECTIONS.map((section) => {
                        const sectionOpen = activeSection === section.heading;
                        return (
                          <div key={section.heading} className="border-b border-gray-100 last:border-b-0">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveSection(sectionOpen ? null : section.heading)
                              }
                              className="flex w-full items-center gap-3.5 px-5 py-3 text-left active:bg-gray-50"
                            >
                              <div className="relative h-13 w-13 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                                <Image
                                  src={section.image}
                                  alt={section.heading}
                                  fill
                                  sizes="52px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[14px] font-semibold leading-snug text-gray-900">
                                  {section.heading}
                                </p>
                                <p className="mt-0.5 text-[12.5px] leading-snug text-gray-400">
                                  {section.description}
                                </p>
                              </div>
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 text-gray-300 transition-transform ${
                                  sectionOpen ? "rotate-180" : ""
                                }`}
                                strokeWidth={2}
                              />
                            </button>

                            {sectionOpen && (
                              <div className="bg-gray-50 pb-1">
                                {section.category.map((item) => (
                                  <Link
                                    key={item.href}
                                    href={`/${item.href}`}
                                    onClick={closeMobileMenu}
                                    className="flex items-center gap-3 px-5 py-2.5 pl-[5.25rem] active:bg-gray-100"
                                  >
                                    <span className="flex-1 text-[13.5px] text-gray-700">
                                      {item.name}
                                    </span>
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-300" />
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Authentic Asian Recipes */}
                  <Link href="/recipes" onClick={closeMobileMenu} className={linkRow}>
                    <BookOpen className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">
                      Authentic Asian Recipes
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </Link>

                  {/* Wishlist */}
                  <Link href="/wishlist" onClick={closeMobileMenu} className={linkRow}>
                    <Heart className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">Wishlist</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </Link>

                  {/* Cart */}
                  <Link href="/cart" onClick={closeMobileMenu} className={linkRow}>
                    <ShoppingCart className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">Cart</span>
                    {itemInCart > 0 && (
                      <span className="mr-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {itemInCart > 99 ? "99+" : itemInCart}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </Link>

                  {/* Contact us */}
                  <Link href="/contact-us" onClick={closeMobileMenu} className={linkRow}>
                    <Headphones className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                    <span className="flex-1 text-[15px] font-normal text-gray-900">Contact us</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                  </Link>

                  {/* Login / Account */}
                  {session ? (
                    <>
                      <Link href="/account" onClick={closeMobileMenu} className={linkRow}>
                        <CircleUserRound className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                        <span className="flex-1 text-[15px] font-normal text-gray-900">My Account</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                      </Link>
                      <Link href="/account/orders" onClick={closeMobileMenu} className={linkRow}>
                        <CircleUserRound className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                        <span className="flex-1 text-[15px] font-normal text-gray-900">Orders</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          closeMobileMenu();
                          clearCart(false);
                          signOut({ callbackUrl: "/" });
                        }}
                        className={linkRow}
                      >
                        <CircleUserRound className="h-[22px] w-[22px] shrink-0 text-red-500" strokeWidth={1.6} />
                        <span className="flex-1 text-[15px] font-normal text-red-500">Logout</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                      </button>
                    </>
                  ) : (
                    <Link href="/login" onClick={closeMobileMenu} className={linkRow}>
                      <CircleUserRound className="h-[22px] w-[22px] shrink-0 text-gray-800" strokeWidth={1.6} />
                      <span className="flex-1 text-[15px] font-normal text-gray-900">Login</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" strokeWidth={2} />
                    </Link>
                  )}

                  {/* Country & Currency switcher in mobile menu */}
                  <div className="mt-2 flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
                    <span className="text-[14px] font-medium text-gray-700">
                      Country &amp; Currency
                    </span>
                    <UpperSelection />
                  </div>
                </div>
              </nav>
            </div>,
            document.body,
          )}
      </div>
    );
  }

  // Exact same mega-menu card — used inside <details> when JS is off
  const noJsShopByCategoryPanel = (
    <div className="no-js-shop-menu overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xl shadow-stone-200/50">
      {/* Generated :has() rules so left labels switch the right panel without JS */}
      <style>{shopCategoryChildren
        .map(
          (_, i) => `
.no-js-shop-menu:has(#no-js-shop-cat-${i}:checked) [data-shop-panel="${i}"] {
  display: flex;
}
.no-js-shop-menu:has(#no-js-shop-cat-${i}:checked) label[for="no-js-shop-cat-${i}"] {
  background: #fff;
  color: #1c1917;
  box-shadow: 0 0 0 1px rgb(254 215 170 / 0.7), 0 1px 2px rgb(0 0 0 / 0.05);
}
.no-js-shop-menu:has(#no-js-shop-cat-${i}:checked) label[for="no-js-shop-cat-${i}"] .no-js-shop-label-text {
  font-weight: 600;
}
.no-js-shop-menu:has(#no-js-shop-cat-${i}:checked) label[for="no-js-shop-cat-${i}"] .no-js-shop-label-icon {
  color: #f97316;
}
`,
        )
        .join("")}</style>

      {shopCategoryChildren.map((_, i) => (
        <input
          key={`radio-${i}`}
          type="radio"
          name="no-js-shop-cat"
          id={`no-js-shop-cat-${i}`}
          className="no-js-shop-radio"
          defaultChecked={i === 0}
        />
      ))}

      <div className="flex h-[20rem]">
        <aside className="flex w-[15.5rem] shrink-0 flex-col border-r border-stone-200/80 bg-[#faf8f5]">
          <p className="px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
            Categories
          </p>
          <div className="flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-3">
            {shopCategoryChildren.map((section, index) => {
              // Same href as the JS mega menu "View all" for this category
              const categoryHref =
                section.category?.find((item) => item.name === "View all")
                  ?.href || "products";

              return (
                <label
                  key={index}
                  htmlFor={`no-js-shop-cat-${index}`}
                  className="no-js-shop-label"
                >
                  {/* Name is a real link (JS off); chevron/padding still selects the panel */}
                  <a
                    href={`/${categoryHref}`}
                    className="no-js-shop-label-text"
                  >
                    {section.heading}
                  </a>
                  <ChevronRight className="no-js-shop-label-icon" />
                </label>
              );
            })}
          </div>
        </aside>

        {shopCategoryChildren.map((section, index) => {
          const viewAllHref =
            section.category?.find((item) => item.name === "View all")?.href ||
            "products";
          const subs =
            section.category?.filter((item) => item.name !== "View all") || [];

          return (
            <div key={index} data-shop-panel={String(index)}>
              <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-6 py-3.5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
                    Subcategories
                  </p>
                  <h3 className="mt-0.5 text-[15px] font-semibold text-stone-900">
                    {section.heading || "Category"}
                  </h3>
                </div>
                <a
                  href={`/${viewAllHref}`}
                  className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-100"
                >
                  View all
                </a>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {subs.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="text-sm text-stone-400">No subcategories yet</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
                    {subs.map((item, i) => (
                      <a
                        key={`${item.href}-${i}`}
                        href={`/${item.href}`}
                        className="rounded-xl border border-transparent px-3 py-2.5 text-[13px] font-medium text-stone-600 transition hover:border-orange-100 hover:bg-orange-50/60 hover:text-orange-700"
                      >
                        {item.name}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-stone-100 bg-[#fff7ed] px-6 py-3">
        <a
          href="/products"
          className="text-sm font-semibold text-orange-600 transition hover:text-orange-700"
        >
          View All Products →
        </a>
      </div>
    </div>
  );

  const noJsHealthyLivingPanel = (
    <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xl shadow-stone-200/50">
      <div
        className={`grid gap-8 p-6 ${
          HEALTHY_LIVING_SECTIONS.length >= 5
            ? "grid-cols-5"
            : HEALTHY_LIVING_SECTIONS.length >= 4
              ? "grid-cols-4"
              : "grid-cols-3"
        }`}
      >
        {HEALTHY_LIVING_SECTIONS.map((section) => (
          <div key={section.heading}>
            <h3 className="mb-3 font-semibold text-gray-800">{section.heading}</h3>
            <ul className="max-h-64 space-y-2 overflow-y-auto text-sm text-gray-600">
              {section.category.map((item) => (
                <li key={item.href}>
                  <a href={`/${item.href}`} className="hover:text-black">
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );

  // ── Desktop: same trigger look; JS opens portal mega menu, no-JS opens <details> ──
  return (
    <div className="notranslate" translate="no">
      {megaMenu}

      <ul className="flex min-w-0 shrink items-center">
        {navLinks.map((link, idx) => (
          <React.Fragment key={link.name}>
            <li className="relative min-w-0">
              {!link.children ? (
                <Link
                  href={`/${(link.hreflink || link.name)
                    .toLowerCase()
                    .replace(/[^a-z0-9\s-]/g, "")
                    .trim()
                    .replace(/\s+/g, "")}`}
                  onClick={() => handleClick(link.name)}
                  className={`${navTriggerClass} ${
                    activeLink === link.name
                      ? "text-orange-500"
                      : "text-gray-700 hover:text-orange-500"
                  }`}
                >
                  <span className="truncate">{link.name}</span>
                </Link>
              ) : (
                <details className="relative">
                  <summary
                    className={`${navTriggerClass} cursor-pointer list-none marker:content-none [&::-webkit-details-marker]:hidden ${
                      activeLink === link.name
                        ? "text-orange-500"
                        : "text-gray-700 hover:text-orange-500"
                    }`}
                    onClick={(e) => {
                      // With JS: same portal mega menu as before (block <details>).
                      // With JS off: this handler never runs, so <details> opens the same layout.
                      e.preventDefault();
                      handleClick(link.name);
                    }}
                  >
                    <span className="truncate">{link.name}</span>
                    <ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0" />
                  </summary>

                  {/* Same layout as the JS mega menu — only used when JS is off */}
                  <div
                    className="hidden nav:block"
                    style={{
                      position: "fixed",
                      left: 0,
                      right: 0,
                      top: "5.5rem",
                      bottom: 0,
                      zIndex: 999998,
                    }}
                  >
                    <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-4 sm:px-6">
                      <div className="pointer-events-auto w-full max-w-4xl">
                        {link.name === "Shop by Category"
                          ? noJsShopByCategoryPanel
                          : noJsHealthyLivingPanel}
                      </div>
                    </div>
                  </div>
                </details>
              )}
            </li>
            {idx < navLinks.length - 1 && (
              <span className="mx-0.5 h-4 w-px shrink-0 bg-gray-300" aria-hidden />
            )}
          </React.Fragment>
        ))}
      </ul>
    </div>
  );
};

export default ResponsiveNavigation;
