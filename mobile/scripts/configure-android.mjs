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

// Dark purple (#1a0d2e) adaptive icon background + lime (#c6f24d) reticle seed foreground
const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1a0d2e</color>
</resources>
`;
fs.writeFileSync(path.join(resDir, "values/ic_launcher_background.xml"), bgXml, "utf8");

const fgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="200"
    android:viewportHeight="200">
    <group
        android:scaleX="0.62"
        android:scaleY="0.62"
        android:translateX="38"
        android:translateY="38">
        <path
            android:pathData="M 116.93,32.08 A 70,70 0 0,1 167.92,83.07"
            android:strokeWidth="6"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
        <path
            android:pathData="M 167.92,116.93 A 70,70 0 0,1 116.93,167.92"
            android:strokeWidth="6"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
        <path
            android:pathData="M 83.07,167.92 A 70,70 0 0,1 32.08,116.93"
            android:strokeWidth="6"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
        <path
            android:pathData="M 32.08,83.07 A 70,70 0 0,1 83.07,32.08"
            android:strokeWidth="6"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
        <path
            android:pathData="M 100,16 L 100,30 M 100,170 L 100,184 M 16,100 L 30,100 M 170,100 L 184,100"
            android:strokeWidth="6"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
        <path
            android:pathData="M 100,55 C 122,75 130,100 100,145 C 70,100 78,75 100,55 Z"
            android:strokeWidth="7"
            android:strokeColor="#c6f24d"
            android:strokeLineJoin="round" />
        <path
            android:pathData="M 100,65 L 100,135"
            android:strokeWidth="5"
            android:strokeColor="#c6f24d"
            android:strokeLineCap="round" />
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
