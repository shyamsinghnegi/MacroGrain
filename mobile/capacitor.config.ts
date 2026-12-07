import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.macrograin.mobile",
  appName: "MacroGrain",
  webDir: "www",
  server: {
    url: "https://macro-grain.vercel.app",
    cleartext: false,
    allowNavigation: ["macro-grain.vercel.app"],
  },
  overrideUserAgent:
    "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  android: {
    backgroundColor: "#0a0a0a",
  },
};

export default config;
