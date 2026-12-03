// apps/web/store/useCategoryFilterStore.ts

import { create } from "zustand";

type CategoryFilterState = {
  // Which home tab is selected ("all" or a category slug)
  selectedSlug: string;
  setSelectedSlug: (slug: string) => void;

  // Which subcategory checkboxes are selected (ids)
  selectedCategories: string[];
  setSelectedCategories: (ids: string[]) => void;
  toggleCategory: (categoryId: string) => void;
  clearCategories: () => void;
};

export const useCategoryFilterStore = create<CategoryFilterState>((set) => ({
  selectedSlug: "all",
  setSelectedSlug: (slug) => set({ selectedSlug: slug }),

  selectedCategories: [],
  setSelectedCategories: (ids) => set({ selectedCategories: ids }),

  toggleCategory: (categoryId) =>
    set((state) => ({
      selectedCategories: state.selectedCategories.includes(categoryId)
        ? state.selectedCategories.filter((id) => id !== categoryId)
        : [...state.selectedCategories, categoryId],
    })),

  clearCategories: () => set({ selectedCategories: [] }),
}));
