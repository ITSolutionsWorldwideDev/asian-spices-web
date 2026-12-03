import { create } from "zustand";

type ReviewsStore = {
  showForm: boolean;

  toggleForm: () => void;
  closeForm: () => void;
};

export const useReviewsStore = create<ReviewsStore>((set, get) => ({
  showForm: false,

  toggleForm: () => set({ showForm: !get().showForm }),

  closeForm: () => set({ showForm: false }),
}));
