import Constants from "expo-constants";

// Metro's host is your PC's current IP, so this follows you across networks.
const host = Constants.expoConfig?.hostUri?.split(":")[0];

export const API_BASE = host
  ? `http://${host}:5000/api`
  : "http://localhost:5000/api";
