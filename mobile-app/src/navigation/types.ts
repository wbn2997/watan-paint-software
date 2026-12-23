import type { NavigatorScreenParams } from '@react-navigation/native';

export type CustomerTabParamList = {
  Home: undefined;
  Search: { query?: string; brand?: string } | undefined;
  History: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Landing: undefined;
  Login: undefined;
  Signup: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string } | undefined;
  PendingApproval: { businessName: string };
  MainTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  SelectTinters: { selectedTinterIds: string[] };
  FormulaDetail: { formulaId: string; targetVolume?: number };
  Favorites: undefined;
  SavedTinters: undefined;
  FormulaReady: { formulaId: string; targetVolume: number };
  CustomMixBuilder: { selectedTinterIds: string[]; mixId?: string };
  CustomMixes: undefined;
  PersonalFormulaDetail: { mixId: string };
};
