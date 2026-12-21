export type AppRole =
  | "super_admin"
  | "admin"
  | "ops_manager"
  | "customer_care"
  | "finance"
  | "content_manager";

export type ShopStatus = "pending" | "active" | "suspended" | "rejected";
export type OrderStatus =
  | "placed"
  | "accepted"
  | "cutting"
  | "packed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "disputed";
export type PaymentStatus =
  | "pending"
  | "pending_verification"
  | "paid"
  | "failed"
  | "refund_requested"
  | "refunded";
export type PaymentMethod = "upi_qr" | "razorpay" | "cod";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          phone: string | null;
          marketing_consent: boolean;
          consent_timestamp: string | null;
          consent_source: string | null;
          is_blocked: boolean;
          blocked_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & { id: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      shops: {
        Row: {
          id: string;
          owner_user_id: string | null;
          name: string;
          phone: string | null;
          area: string;
          address: string | null;
          pincode: string;
          lat: number;
          lng: number;
          delivery_radius_km: number;
          base_delivery_fee: number;
          per_km_fee: number;
          upi_id: string | null;
          upi_qr_path: string | null;
          fssai_number: string | null;
          fssai_doc_path: string | null;
          licence_doc_path: string | null;
          shop_photo_path: string | null;
          status: ShopStatus;
          is_open: boolean;
          is_demo: boolean;
          rating: number;
          admin_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["shops"]["Row"]> & { name: string };
        Update: Partial<Database["public"]["Tables"]["shops"]["Row"]>;
      };
      shop_products: {
        Row: {
          id: string;
          shop_id: string;
          catalogue_id: string | null;
          custom_name_en: string | null;
          custom_name_ta: string | null;
          category: "Dam" | "Sea";
          price_per_kg: number;
          gross_weight_options: number[];
          net_yield_pct: number;
          cut_styles: string[];
          stock_status: "in_stock" | "low_stock" | "sold_out";
          is_available: boolean;
          photo_path: string | null;
          is_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["shop_products"]["Row"]> & {
          shop_id: string;
          price_per_kg: number;
        };
        Update: Partial<Database["public"]["Tables"]["shop_products"]["Row"]>;
      };
      orders: {
        Row: {
          id: string;
          invoice_no: string;
          customer_id: string | null;
          shop_id: string;
          customer_name: string;
          customer_phone: string;
          delivery_address: string | null;
          landmark: string | null;
          pincode: string | null;
          delivery_lat: number | null;
          delivery_lng: number | null;
          distance_km: number | null;
          subtotal: number;
          delivery_fee: number;
          discount: number;
          total_amount: number;
          coupon_code: string | null;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          order_status: OrderStatus;
          eta_minutes: number | null;
          is_late: boolean;
          leak_proof_checks: Record<string, boolean> | null;
          parcel_photo_path: string | null;
          dispatch_provider: "own_rider" | "rapido" | "porter" | null;
          rider_name: string | null;
          rider_phone: string | null;
          vehicle_no: string | null;
          tracking_url: string | null;
          handover_otp: string | null;
          customer_care_notes: string | null;
          cancellation_reason: string | null;
          is_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["orders"]["Row"]> & {
          invoice_no: string;
          shop_id: string;
          customer_name: string;
          customer_phone: string;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: AppRole;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["user_roles"]["Row"]> & {
          user_id: string;
          role: AppRole;
        };
        Update: Partial<Database["public"]["Tables"]["user_roles"]["Row"]>;
      };
    };
  };
}
