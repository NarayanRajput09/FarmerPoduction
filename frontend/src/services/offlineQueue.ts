export interface OfflineBookingDraft {
  id: string;
  centre_id: number;
  centre_name: string;
  crop_id: number;
  crop_name: string;
  slot_id: number;
  slot_label: string;
  slot_date: string;
  estimated_quantity_quintals: number;
  notes?: string;
  created_at: string;
}

const DRAFT_KEY = "kisanslot_offline_booking_drafts";

export function loadOfflineDrafts(): OfflineBookingDraft[] {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOfflineDraft(draft: Omit<OfflineBookingDraft, "id" | "created_at">): OfflineBookingDraft {
  const existing = loadOfflineDrafts();
  const next: OfflineBookingDraft = {
    ...draft,
    id: `DRAFT-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify([next, ...existing]));
  return next;
}

export function removeOfflineDraft(id: string): void {
  const remaining = loadOfflineDrafts().filter((d) => d.id !== id);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(remaining));
}
