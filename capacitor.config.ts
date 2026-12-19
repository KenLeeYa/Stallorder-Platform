// Scaffold-only configuration for the conditional merchant Android app.
// Capacitor packages are not installed in this branch. This file deliberately
// avoids importing `@capacitor/cli` types so existing typecheck stays green.
// Replace appId only after KY approves the final application ID. The value
// below is a non-production placeholder and must not be used for Play signing.
const config = {
  appId: "com.example.stallorder.placeholder",
  appName: "StallOrder",
  // Next.js SSR has no static export. `public` exists only so Capacitor CLI
  // validation has a valid directory; it is not a runnable web shell.
  // A real candidate requires an approved remote-loading (server.url) or
  // separate static-export design before running the Android WebView.
  webDir: "public",
  server: {
    androidScheme: "https",
    // Never hardcode Production or a remote URL here. Keep cleartext disabled.
    cleartext: false,
  },
} as const;

export { config };
export default config;
