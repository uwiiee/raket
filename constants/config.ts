/*
//offline config.ts

import Constants from "expo-constants";

// Metro's host is your PC's current IP, so this follows you across networks.
const host = Constants.expoConfig?.hostUri?.split(":")[0];

export const API_BASE = host
  ? `http://${host}:5000/api`
  : "http://localhost:5000/api";
*/

//online config.ts
import Constants from "expo-constants";

// 1) Installed APK / production: the address of your deployed backend,
//    set with EXPO_PUBLIC_API_URL (see eas.json and .env.example).
//    It is written into the app when the APK is built.
const fromEnv = process.env.EXPO_PUBLIC_API_URL;

// 2) Development in Expo Go: Metro's host is your PC's current IP,
//    so this still follows you across Wi-Fi networks.
const devHost = Constants.expoConfig?.hostUri?.split(":")[0];

export const API_BASE =
  fromEnv ?? (devHost ? `http://${devHost}:5000/api` : "http://localhost:5000/api");