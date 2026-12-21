# WATAN Mobile App

Premium React Native Expo application for WATAN customer onboarding.

## Screens

- Landing and customer authentication (Login, Create Account, Forgot Password, Pending Approval)
- Customer tabs (Home, Search, History, Profile)
- Tinter selection and Custom Mix Builder
- Formula Details and Formula Ready
- Favorites and saved custom mixes

The customer journey supports shade/tinter search by text or voice, multi-tinter selection, live custom-mix calculations, formula scaling, favorites, PDF sharing, and WhatsApp sharing. Customer access remains gated by admin approval.

Customers cannot enter the home screen until an Admin approves the account.

## API URL

Copy `.env.example` to `.env` and set:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.8:8001
```

Use this computer's LAN IP. `localhost` works only on the same machine or emulator, not on a physical Expo Go device.

The backend must listen on `0.0.0.0`, not only `127.0.0.1`.

## Run

```bash
npm install
npx expo start
```

Voice recognition uses the native `expo-speech-recognition` module and requires a development build on iOS/Android; Expo Go can still use typed search. The Search screen supports English (`en-US`) and Urdu (`ur-PK`) recognition.

The landing hero photo is by [D. Panyukov on Unsplash](https://unsplash.com/photos/a-green-sports-car-parked-in-front-of-a-building-7Qyraag8emM), used under the [Unsplash License](https://unsplash.com/license).

## Structure

- `src/api` — reusable FastAPI client
- `src/context` — authentication session
- `src/screens` — landing, auth, pending, and home
- `src/navigation` — protected customer stack
- `src/components` — branded UI building blocks
