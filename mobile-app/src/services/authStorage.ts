import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthUser } from '../types';

const TOKEN_KEY = 'watan.access_token';
const USER_KEY = 'watan.user';

export async function saveSession(token: string, user: AuthUser): Promise<void> {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, token],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function loadSession(): Promise<{ token: string; user: AuthUser } | null> {
  const entries = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY]);
  const token = entries[0][1];
  const rawUser = entries[1][1];
  if (!token || !rawUser) {
    return null;
  }

  try {
    return { token, user: JSON.parse(rawUser) as AuthUser };
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}
