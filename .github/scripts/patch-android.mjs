import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const appDir = path.join(androidDir, 'app');
const resDir = path.join(appDir, 'src', 'main', 'res');
const manifestPath = path.join(appDir, 'src', 'main', 'AndroidManifest.xml');
const stringsPath = path.join(resDir, 'values', 'strings.xml');
const buildGradlePath = path.join(appDir, 'build.gradle');
const configPath = path.join(rootDir, 'capacitor.config.json');

const rawAppUrl = (process.env.APP_URL || 'https://kingsofthedeep.vercel.app').trim();
let parsedUrl;
try {
  parsedUrl = new URL(rawAppUrl);
} catch {
  throw new Error(`Invalid APP_URL: ${rawAppUrl}`);
}
if (parsedUrl.protocol !== 'https:') {
  throw new Error(`APP_URL must use https:// (received: ${parsedUrl.protocol})`);
}
const appUrl = parsedUrl.toString().replace(/\/+$/, '');
const appOrigin = parsedUrl.origin;
const appHost = parsedUrl.hostname;
const appName = 'فرسان المرجان';
const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const versionName = String(process.env.APP_VERSION_NAME || packageJson.version || '1.0.0').trim();
const versionCodeRaw = Number.parseInt(process.env.APP_VERSION_CODE || '1', 10);
const versionCode = Number.isFinite(versionCodeRaw) && versionCodeRaw > 0 ? versionCodeRaw : 1;

// 1. Update capacitor.config.json with validated APP_URL if needed
const capConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
capConfig.appName = appName;
capConfig.server = {
  ...(capConfig.server || {}),
  url: appUrl,
  cleartext: false,
  androidScheme: 'https',
};
fs.writeFileSync(configPath, JSON.stringify(capConfig, null, 2) + '\n', 'utf8');
console.log(`[patch-android] Configured server.url = ${appUrl}`);

// 2. Update Android strings.xml
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(
    /<string name="app_name">[^<]*<\/string>/,
    `<string name="app_name">${appName}</string>`
  );
  stringsXml = stringsXml.replace(
    /<string name="title_activity_main">[^<]*<\/string>/,
    `<string name="title_activity_main">${appName}</string>`
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
  console.log('[patch-android] Updated strings.xml');
}

// 3. Enforce HTTPS-only traffic & INTERNET permission in AndroidManifest.xml
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('android.permission.INTERNET')) {
    manifest = manifest.replace(
      /<application\b/,
      '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
    );
  }
  if (/android:usesCleartextTraffic="[^"]*"/.test(manifest)) {
    manifest = manifest.replace(
      /android:usesCleartextTraffic="[^"]*"/,
      'android:usesCleartextTraffic="false"'
    );
  } else {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:usesCleartextTraffic="false"'
    );
  }
  if (!manifest.includes('kingsofthedeep')) {
    const deepLinkFilters = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="kingsofthedeep" android:host="open" />
            </intent-filter>
            <intent-filter android:autoVerify="false">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${appHost}" />
            </intent-filter>
        </activity>`;
    manifest = manifest.replace(/<\/activity>/, deepLinkFilters);
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('[patch-android] Updated AndroidManifest.xml (HTTPS-only + deep link filters)');
}

// 4. Patch build.gradle with versionCode/versionName and optional env-gated release signing
if (fs.existsSync(buildGradlePath)) {
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

  if (!gradle.includes('KOD_SIGNING_CONFIGURED')) {
    const signingBlock = `
    // KOD_SIGNING_CONFIGURED: Optional release signing via GitHub Actions Secrets
    signingConfigs {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            def ksPass = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            def kAlias = System.getenv("ANDROID_KEY_ALIAS")
            def kPass = System.getenv("ANDROID_KEY_PASSWORD")
            if (ksPath && ksPass && kAlias && kPass) {
                storeFile file(ksPath)
                storePassword ksPass
                keyAlias kAlias
                keyPassword kPass
            }
        }
    }
`;
    gradle = gradle.replace(/buildTypes\s*\{/, `${signingBlock}\n    buildTypes {`);
    gradle = gradle.replace(
      /(release\s*\{)/,
      `$1\n            if (System.getenv("ANDROID_KEYSTORE_PATH") && System.getenv("ANDROID_KEYSTORE_PASSWORD") && System.getenv("ANDROID_KEY_ALIAS") && System.getenv("ANDROID_KEY_PASSWORD")) {\n                signingConfig signingConfigs.release\n            }`
    );
  }

  if (!gradle.includes('androidx.webkit:webkit')) {
    gradle = gradle.replace(
      /dependencies\s*\{/,
      `dependencies {\n    implementation "androidx.webkit:webkit:1.12.1"`
    );
  }

  fs.writeFileSync(buildGradlePath, gradle, 'utf8');
  console.log(`[patch-android] Updated build.gradle (v${versionName} / code ${versionCode} + androidx.webkit:webkit:1.12.1)`);
}

// 5. Find and patch MainActivity.java to flag native app context before page scripts run
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(fullPath);
      if (found) return found;
    } else if (entry.isFile() && entry.name === 'MainActivity.java') {
      return fullPath;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(path.join(appDir, 'src', 'main', 'java'));
if (!mainActivityPath) {
  throw new Error('Could not locate generated MainActivity.java');
}

const pkgMatch = fs.readFileSync(mainActivityPath, 'utf8').match(/^package\s+([^;]+);/m);
const javaPackage = pkgMatch ? pkgMatch[1] : 'com.kingsofthedeep.app';

const mainActivityJava = `package ${javaPackage};

import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private static final String GAME_ORIGIN = "${appOrigin}";
    private static final String GAME_HOST = "${appHost}";
    private static final String NATIVE_FLAG_SCRIPT = "window.__KOD_NATIVE_APP__ = true;";

    private static boolean isAllowedInAppHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase();
        return lower.equals(GAME_HOST.toLowerCase())
            || lower.endsWith("." + GAME_HOST.toLowerCase())
            || lower.equals("accounts.google.com")
            || lower.endsWith(".google.com")
            || lower.endsWith(".firebaseapp.com")
            || lower.endsWith(".supabase.co");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }

        WebView webView = this.bridge.getWebView();
        WebSettings settings = webView.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Set<String> allowedOrigins = new HashSet<>(Collections.singletonList(GAME_ORIGIN));
            WebViewCompat.addDocumentStartJavaScript(webView, NATIVE_FLAG_SCRIPT, allowedOrigins);
        }

        webView.setWebViewClient(new BridgeWebViewClient(this.bridge) {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                try {
                    Uri parsed = Uri.parse(url);
                    if (parsed.getHost() != null && parsed.getHost().equalsIgnoreCase(GAME_HOST)) {
                        view.evaluateJavascript(NATIVE_FLAG_SCRIPT, null);
                    }
                } catch (Exception ignored) {
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                String host = uri.getHost();

                if (!scheme.equals("http") && !scheme.equals("https")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                        return true;
                    } catch (Exception ignored) {
                        return true;
                    }
                }

                if (isAllowedInAppHost(host)) {
                    return false;
                }

                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                } catch (Exception ignored) {
                    return false;
                }
            }
        });
    }
}
`;
fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
console.log(`[patch-android] Patched ${mainActivityPath}`);

// 6. Generate crisp Android launcher icons from public/icon-512.png (zero blur, no double border)
const sourceIcon = path.join(rootDir, 'public', 'icon-512.png');
const densities = [
  { folder: 'mipmap-mdpi', icon: 48, foreground: 108 },
  { folder: 'mipmap-hdpi', icon: 72, foreground: 162 },
  { folder: 'mipmap-xhdpi', icon: 96, foreground: 216 },
  { folder: 'mipmap-xxhdpi', icon: 144, foreground: 324 },
  { folder: 'mipmap-xxxhdpi', icon: 192, foreground: 432 },
];

function hasConvert() {
  try {
    execFileSync('convert', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

if (fs.existsSync(sourceIcon) && hasConvert()) {
  for (const d of densities) {
    const outDir = path.join(resDir, d.folder);
    fs.mkdirSync(outDir, { recursive: true });
    for (const fileName of ['ic_launcher.png', 'ic_launcher_round.png']) {
      execFileSync('convert', [
        sourceIcon,
        '-filter', 'Lanczos',
        '-resize', `${d.icon}x${d.icon}!`,
        '-alpha', 'off',
        '-strip',
        `PNG24:${path.join(outDir, fileName)}`,
      ]);
    }
    execFileSync('convert', [
      sourceIcon,
      '-filter', 'Lanczos',
      '-resize', `${d.foreground}x${d.foreground}!`,
      '-alpha', 'off',
      '-strip',
      `PNG24:${path.join(outDir, 'ic_launcher_foreground.png')}`,
    ]);
  }
  const bgPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(bgPath), { recursive: true });
  fs.writeFileSync(
    bgPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0b1329</color>\n</resources>\n`,
    'utf8'
  );
  console.log('[patch-android] Generated crisp Android launcher icons');
} else {
  console.warn('[patch-android] Skipped icon resize (source icon or ImageMagick convert not available)');
}
