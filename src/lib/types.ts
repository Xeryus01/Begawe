export type OrderStatus = 'awaiting_provider' | 'awaiting_payment' | 'scheduled' | 'on_the_way' | 'arrived' | 'awaiting_confirmation' | 'completed' | 'cancelled' | 'expired' | 'disputed';
export type Person = { full_name: string; photo_path: string | null };
export type Order = {
  id: string; client_id: string; provider_id: string | null; service_id: string | null; title: string; status: OrderStatus;
  price: number; commission: number; provider_net: number; scheduled_at: string | null; district: string; status_since: string;
  proof_photo_path: string | null; created_at: string;
};
export type Category = { id: string; name: string; group: 'rumah' | 'digital' | 'studio'; is_open: boolean; sort: number };
export type Service = { id: string; category_id: string; name: string; scope: string; is_visit: boolean; active: boolean };
export type Symptom = { id: string; category_id: string; label: string; photo_hints: string[]; danger: boolean };
export type Found = { provider_id: string; name: string; photo_path: string | null; price: number; distance_m: number; rating: number | null; rating_count: number; reason: string };
export type Provider = { user_id: string; verification: 'pending' | 'approved' | 'rejected'; reject_reason: string | null; is_ready: boolean; rating_avg: number | null; rating_count: number; completed_count: number; submitted_at: string };
export type Offer = { id: string; thread_id: string; kind: 'check' | 'extra'; amount: number; note: string; is_visit: boolean; status: 'sent' | 'accepted' | 'declined'; created_at: string };
export type Thread = { id: string; kind: 'order' | 'check' | 'help'; client_id: string; provider_id: string | null; inquiry_id: string | null; order_id: string | null };
export type LatLng = { lat: number; lng: number };
