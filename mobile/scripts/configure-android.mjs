import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const manifestPath = path.join(root, "android/app/src/main/AndroidManifest.xml");
const stringsPath = path.join(root, "android/app/src/main/res/values/strings.xml");

let manifest = fs.readFileSync(manifestPath, "utf8");

if (!manifest.includes("ACTION_SHOW_PERMISSIONS_RATIONALE")) {
  manifest = manifest.replace(
    "</activity>",
    `
            <intent-filter>
                <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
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
    `    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_ACTIVE_CALORIES_BURNED" />

    <queries>
        <package android:name="com.google.android.apps.healthdata" />
    </queries>
</manifest>`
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

console.log("Configured AndroidManifest.xml and strings.xml for Health Connect.");
