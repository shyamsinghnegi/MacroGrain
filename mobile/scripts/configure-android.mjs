import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const resDir = path.join(root, "android/app/src/main/res");
const manifestPath = path.join(root, "android/app/src/main/AndroidManifest.xml");
const stringsPath = path.join(resDir, "values/strings.xml");

let manifest = fs.readFileSync(manifestPath, "utf8");

if (!manifest.includes("ACTION_SHOW_PERMISSIONS_RATIONALE")) {
  manifest = manifest.replace(
    "</activity>",
    `
            <intent-filter>
                <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
            </intent-filter>

            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="app.macrograin.mobile" android:host="auth" />
            </intent-filter>
        </activity>

        <activity-alias
            android:name="ViewPermissionUsageActivity"
            android:exported="true"
            android:targetActivity=".MainActivity"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>`
  );
}

if (!manifest.includes("android.permission.health.READ_STEPS")) {
  manifest = manifest.replace(
    "</manifest>",
    `    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_ACTIVE_CALORIES_BURNED" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />

    <queries>
        <package android:name="com.google.android.apps.healthdata" />
    </queries>
</manifest>`
  );
} else if (!manifest.includes("android.permission.VIBRATE")) {
  manifest = manifest.replace(
    "</manifest>",
    `    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>`
  );
}

fs.writeFileSync(manifestPath, manifest, "utf8");

let strings = fs.readFileSync(stringsPath, "utf8");
if (!strings.includes("health_connect_privacy_policy_url")) {
  strings = strings.replace(
    "</resources>",
    `    <string name="health_connect_privacy_policy_url">https://macro-grain.vercel.app/privacy</string>\n</resources>`
  );
  fs.writeFileSync(stringsPath, strings, "utf8");
}

// Pure black (#000000) adaptive icon background + crisp white (#ffffff) GrainBuddy mascot foreground
const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#000000</color>
</resources>
`;
fs.writeFileSync(path.join(resDir, "values/ic_launcher_background.xml"), bgXml, "utf8");

const fgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="3.375"
        android:scaleY="3.375"
        android:translateX="27"
        android:translateY="27">
        <!-- Sprout stem -->
        <path android:fillColor="#ffffff" android:pathData="M7,1 H9 V3 H7 Z" />
        <path android:fillColor="#ffffff" android:pathData="M8,1 H10 V2 H8 Z" />
        <!-- Grain body -->
        <path android:fillColor="#ffffff" android:pathData="M5,3 H11 V4 H5 Z" />
        <path android:fillColor="#ffffff" android:pathData="M4,4 H12 V6 H4 Z" />
        <path android:fillColor="#ffffff" android:pathData="M3,6 H13 V11 H3 Z" />
        <path android:fillColor="#ffffff" android:pathData="M4,11 H12 V13 H4 Z" />
        <path android:fillColor="#ffffff" android:pathData="M5,13 H11 V14 H5 Z" />
        <!-- Little feet -->
        <path android:fillColor="#ffffff" android:pathData="M5,14 H7 V15 H5 Z" />
        <path android:fillColor="#ffffff" android:pathData="M9,14 H11 V15 H9 Z" />
        <!-- Eyes & smile -->
        <path android:fillColor="#000000" android:pathData="M5,7 H6.5 V9 H5 Z" />
        <path android:fillColor="#000000" android:pathData="M9.5,7 H11 V9 H9.5 Z" />
        <path android:fillColor="#000000" android:pathData="M7,10 H9 V11 H7 Z" />
    </group>
</vector>
`;
fs.mkdirSync(path.join(resDir, "drawable"), { recursive: true });
fs.writeFileSync(path.join(resDir, "drawable/ic_launcher_foreground.xml"), fgXml, "utf8");

const anydpiDir = path.join(resDir, "mipmap-anydpi-v26");
fs.mkdirSync(anydpiDir, { recursive: true });
const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;
fs.writeFileSync(path.join(anydpiDir, "ic_launcher.xml"), adaptiveIconXml, "utf8");
fs.writeFileSync(path.join(anydpiDir, "ic_launcher_round.xml"), adaptiveIconXml, "utf8");

// Remove Capacitor's default PNG foreground/background assets if present so our vector icon wins
for (const entry of fs.readdirSync(resDir)) {
  if (entry.startsWith("mipmap-") && entry !== "mipmap-anydpi-v26") {
    for (const file of ["ic_launcher_foreground.png", "ic_launcher_background.png"]) {
      const p = path.join(resDir, entry, file);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}
const drawableV24Fg = path.join(resDir, "drawable-v24/ic_launcher_foreground.xml");
if (fs.existsSync(drawableV24Fg)) fs.unlinkSync(drawableV24Fg);

const stylesPath = path.join(resDir, "values/styles.xml");
let styles = fs.readFileSync(stylesPath, "utf8");
if (!styles.includes("windowLayoutInDisplayCutoutMode")) {
  styles = styles.replace(
    "</style>\n\n\n    <style name=\"AppTheme.NoActionBarLaunch\"",
    `        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowBackground">#09080c</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>


    <style name="AppTheme.NoActionBarLaunch"`
  );
  // Fallback if line endings differ
  if (!styles.includes("windowLayoutInDisplayCutoutMode")) {
    styles = styles.replace(
      "<item name=\"android:background\">@null</item>",
      `<item name="android:background">@null</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowBackground">#09080c</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>`
    );
  }
  fs.writeFileSync(stylesPath, styles, "utf8");
}

// Write MainActivity with edge-to-edge display + diagnostic WebViewClient so any main-frame
// load/HTTP error shows the exact error code & description instead of
// Android's generic "This page couldn't load" screen.
const mainActivityPath = path.join(root, "android/app/src/main/java/app/macrograin/mobile/MainActivity.java");
const mainActivityJava = `package app.macrograin.mobile;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        WindowInsetsControllerCompat insetsController =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
            insetsController.setAppearanceLightNavigationBars(false);
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setWebViewClient(new BridgeWebViewClient(this.bridge) {
                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    if (request != null && request.isForMainFrame()) {
                        String url = request.getUrl() != null ? request.getUrl().toString() : "";
                        String msg = "WebView Error " + error.getErrorCode() + ": " + error.getDescription() + "\\nURL: " + url;
                        String html = "<html><body style='background:#0a0a0a;color:#ededed;font-family:monospace;padding:32px;'>"
                            + "<h3 style='color:#c6f24d;'>MacroGrain Load Error</h3>"
                            + "<pre style='white-space:pre-wrap;font-size:13px;'>" + msg + "</pre>"
                            + "<button onclick=\\"location.href='https://macro-grain.vercel.app'\\" style='margin-top:16px;padding:12px 20px;border-radius:999px;border:none;background:#c6f24d;color:#0a0a0a;font-weight:bold;'>Retry</button>"
                            + "</body></html>";
                        view.loadDataWithBaseURL("https://macro-grain.vercel.app", html, "text/html", "UTF-8", null);
                        return;
                    }
                    super.onReceivedError(view, request, error);
                }

                @Override
                public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                    if (request != null && request.isForMainFrame() && errorResponse.getStatusCode() >= 400) {
                        String url = request.getUrl() != null ? request.getUrl().toString() : "";
                        String msg = "HTTP " + errorResponse.getStatusCode() + " " + errorResponse.getReasonPhrase() + "\\nURL: " + url;
                        String html = "<html><body style='background:#0a0a0a;color:#ededed;font-family:monospace;padding:32px;'>"
                            + "<h3 style='color:#c6f24d;'>MacroGrain HTTP Error</h3>"
                            + "<pre style='white-space:pre-wrap;font-size:13px;'>" + msg + "</pre>"
                            + "<button onclick=\\"location.href='https://macro-grain.vercel.app'\\" style='margin-top:16px;padding:12px 20px;border-radius:999px;border:none;background:#c6f24d;color:#0a0a0a;font-weight:bold;'>Retry</button>"
                            + "</body></html>";
                        view.loadDataWithBaseURL("https://macro-grain.vercel.app", html, "text/html", "UTF-8", null);
                        return;
                    }
                    super.onReceivedHttpError(view, request, errorResponse);
                }
            });
            this.bridge.getWebView().loadUrl("https://macro-grain.vercel.app");
        }
    }
}
`;
fs.writeFileSync(mainActivityPath, mainActivityJava, "utf8");

console.log("Configured AndroidManifest.xml, strings.xml, dark purple launcher icon, and MainActivity.");
