import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.vabnex.fisso",
  appName: "Fisso",
  webDir: "www",
  server: {
    url: "https://fissofish.in/",
    cleartext: false,
    allowNavigation: [
      "fissofish.in",
      "*.fissofish.in",
      "checkout.razorpay.com",
      "api.razorpay.com",
      "wa.me",
      "api.whatsapp.com",
      "maps.google.com",
    ],
    errorPath: "index.html",
  },
  ios: {
    scheme: "Fisso",
    contentInset: "automatic",
    allowsLinkPreview: true,
    scrollEnabled: true,
    backgroundColor: "#031628",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#031628",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#031628",
      overlaysWebView: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
