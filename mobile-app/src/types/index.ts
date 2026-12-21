export type UserRole = 'admin' | 'sales' | 'customer';
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'blocked';

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  full_name: string;
  business_name: string;
  mobile: string;
  rejection_reason: string | null;
};

export type LoginFormValues = {
  identifier: string;
  password: string;
};

export type LoginFormErrors = {
  identifier?: string;
  password?: string;
};

export type SignupFormValues = {
  fullName: string;
  businessName: string;
  mobile: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type SignupFormErrors = Partial<Record<keyof SignupFormValues, string>>;
