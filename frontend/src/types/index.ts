export type UserRole = "farmer" | "staff" | "officer" | "admin";

export interface FarmerProfile {
  farmer_code: string;
  land_area_acres: number;
  primary_crops?: string | null;
  bank_account_last4?: string | null;
  ifsc_code?: string | null;
  kyc_verification_status: string;
}

export interface User {
  id: number;
  full_name: string;
  mobile_number: string;
  email?: string | null;
  role: UserRole;
  state: string;
  district: string;
  village: string;
  preferred_language: "en" | "hi";
  is_active: boolean;
  assigned_centre_id?: number | null;
  assigned_centre_name?: string | null;
  farmer_profile?: FarmerProfile | null;
  created_at: string;
}

export interface ProcurementCentre {
  id: number;
  code: string;
  name: string;
  name_hi: string;
  state: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  daily_capacity_slots: number;
  daily_capacity_quintals: number;
  operational_status: "OPERATIONAL" | "DELAYED" | "UNAVAILABLE";
  equipment_status: "READY" | "MAINTENANCE" | "OFFLINE";
  staff_available_count: number;
  operational_notes?: string | null;
  contact_phone?: string | null;
  open_time: string;
  close_time: string;
  is_active: boolean;
}

export interface Crop {
  id: number;
  code: string;
  name: string;
  name_hi: string;
  category: string;
  msp_per_quintal: number;
  unit: string;
  moisture_limit_pct: number;
  is_active: boolean;
}

export interface SlotAvailability {
  id: number;
  centre_id: number;
  slot_date: string;
  start_time: string;
  end_time: string;
  slot_label: string;
  max_capacity: number;
  booked_count: number;
  remaining_slots: number;
  max_quantity_quintals: number;
  booked_quantity_quintals: number;
  remaining_quantity_quintals: number;
  is_active: boolean;
  recommended: boolean;
  recommendation_reason?: string | null;
}

export interface WeatherInfo {
  source: string;
  is_live: boolean;
  is_demo: boolean;
  available: boolean;
  temperature_c?: number | null;
  condition: string;
  humidity_pct?: number | null;
  advisory: string;
}

export interface CentreReadiness {
  centre_id: number;
  centre_name: string;
  recommendation: "GO" | "WAIT" | "RESCHEDULE";
  operational_status: string;
  equipment_status: string;
  staff_available_count: number;
  queue_waiting_count: number;
  estimated_wait_minutes: number;
  available_slots_today: number;
  reasons: string[];
  weather: WeatherInfo;
  checked_at: string;
}

export interface DigitalToken {
  id: number;
  token_number: string;
  token_sequence: number;
  qr_payload: string;
  qr_signature: string;
  issued_at: string;
  expires_at: string;
  is_valid: boolean;
}

export interface Booking {
  id: number;
  booking_code: string;
  farmer_id: number;
  farmer_name: string;
  centre_id: number;
  centre_name: string;
  centre_district: string;
  crop_id: number;
  crop_name: string;
  crop_name_hi: string;
  slot_id: number;
  slot_label: string;
  start_time: string;
  end_time: string;
  booking_date: string;
  estimated_quantity_quintals: number;
  status: string;
  notes?: string | null;
  cancellation_reason?: string | null;
  created_at: string;
  digital_token?: DigitalToken | null;
  queue_position?: number | null;
  estimated_wait_minutes?: number | null;
  current_serving_token?: string | null;
  readiness_recommendation?: "GO" | "WAIT" | "RESCHEDULE" | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  title_hi: string;
  message: string;
  message_hi: string;
  category: string;
  channel: string;
  is_read: boolean;
  created_at: string;
}

export interface PaymentRecord {
  id: number;
  procurement_record_id: number;
  crop_quantity_quintals: number;
  msp_reference_value: number;
  amount: number;
  status: string;
  payment_reference: string;
  is_simulated: boolean;
  transaction_date?: string | null;
  remarks?: string | null;
  crop_name?: string | null;
  centre_name?: string | null;
  booking_code?: string | null;
}

export interface ProcurementTimeline {
  id: number;
  booking_id: number;
  booking_code: string;
  crop_name: string;
  centre_name: string;
  current_stage: string;
  stages: string[];
  gross_weight_quintals?: number | null;
  tare_weight_quintals?: number | null;
  net_weight_quintals?: number | null;
  accepted_quantity_quintals?: number | null;
  msp_rate_per_quintal: number;
  total_amount?: number | null;
  weighbridge_slip_no?: string | null;
  operational_notes?: string | null;
  arrived_at?: string | null;
  weighed_at?: string | null;
  quality_checked_at?: string | null;
  completed_at?: string | null;
  quality_check?: {
    moisture_pct: number;
    foreign_matter_pct: number;
    damaged_grain_pct: number;
    grade: string;
    passed: boolean;
    remarks?: string | null;
    checked_at: string;
  } | null;
  payment_record?: PaymentRecord | null;
}
