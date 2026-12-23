export type ShadeSummary = {
  id: string;
  name: string;
  car_brand: string;
  color_name: string;
  color_code: string;
  system_type?: TinterSystemType | null;
  color_description: string;
  color_hex: string;
  version: number;
  version_date: string;
  total_volume: number;
  total_weight: number;
  tinter_count: number;
  is_favorite: boolean;
};

export type ShadeListResponse = {
  items: ShadeSummary[];
  total: number;
  page: number;
  page_size: number;
  brands: string[];
};

export type TinterSystemType = '1K' | '2K';

export type FormulaLine = {
  tinter_id: string;
  tinter_code: string;
  tinter_name: string;
  system_type?: TinterSystemType | null;
  unit: string;
  ltr: number;
  specific_gravity: number;
  weight_g: number;
  volume_l: number;
  price?: number | null;
  purchase_rate: number | null;
  selling_rate: number | null;
  purchase_cost: number | null;
  selling_amount: number | null;
};

export type FormulaCosting = {
  purchase_cost: number | null;
  selling_price: number;
  profit: number | null;
  profit_margin: number | null;
};

export type CustomerTinter = {
  id: string;
  code: string;
  description: string;
  brand?: string;
  system_type?: TinterSystemType | null;
  unit: string;
  ltr: number;
  specific_gravity: number;
  status: string;
  selling_price_per_liter?: number | null;
  is_favorite?: boolean;
};

export type CustomerTinterListResponse = {
  items: CustomerTinter[];
  total: number;
  page: number;
  page_size: number;
  units: string[];
  system_types?: string[];
};

export type CustomerCustomMixLine = {
  tinter_id: string;
  tinter_code: string;
  tinter_description: string;
  system_type?: TinterSystemType | null;
  unit: string;
  ltr: number;
  specific_gravity: number;
  weight_g: number;
  volume_l: number;
  selling_price_per_liter: number;
  estimated_cost: number;
};

export type CustomerCustomMix = {
  id: string;
  name: string;
  system_type?: TinterSystemType | null;
  is_favorite?: boolean;
  total_weight: number;
  total_volume: number;
  estimated_cost: number;
  created_at: string;
  updated_at: string;
  lines: CustomerCustomMixLine[];
};

export type CustomerCustomMixListResponse = {
  items: CustomerCustomMix[];
  total: number;
};

export type CustomerFormula = {
  id: string;
  family_id: string;
  name: string;
  car_brand: string;
  color_name: string;
  color_code: string;
  system_type?: TinterSystemType | null;
  color_description: string;
  color_hex: string;
  version: number;
  version_date: string;
  base_volume: number;
  status: string;
  total_weight: number;
  total_volume: number;
  tinter_count: number;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  lines: FormulaLine[];
  costing: FormulaCosting | null;
  is_favorite: boolean;
  target_volume: number;
  original_volume: number;
};

export type CustomerDashboard = {
  welcome_name: string;
  recent_formulas: ShadeSummary[];
  favorite_formulas: ShadeSummary[];
  history_count: number;
  favorite_count: number;
  favorite_tinter_count?: number;
};

export type HistoryItem = {
  id: string;
  formula: ShadeSummary;
  target_volume: number;
  viewed_at: string;
};

export type HistoryListResponse = {
  items: HistoryItem[];
  created_formulas?: CustomerCustomMix[];
  total: number;
};

export type ClearHistoryResponse = {
  cleared_views: number;
  cleared_formula_entries: number;
  message: string;
};

export type FavoriteResponse = {
  formula_id: string;
  is_favorite: boolean;
};

export type FavoriteTinterResponse = {
  tinter_id: string;
  is_favorite: boolean;
};
