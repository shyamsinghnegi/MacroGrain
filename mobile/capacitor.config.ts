import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.macrograin.mobile",
  appName: "MacroGrain",
  webDir: "www",
  server: {
    url: "https://macro-grain.vercel.app",
    cleartext: false,
  },
  android: {
    backgroundColor: "#0a0a0a",
  },
};

export default config;
