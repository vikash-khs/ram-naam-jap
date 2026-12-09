#!/usr/bin/env node
/**
 * Fails fast (before the slow Android build) when the app configuration is broken:
 * missing assets, wrong package ids, missing Firebase settings, or sounds/plugins that do not exist.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const errors = [];
const exists = rel => fs.existsSync(path.join(root, rel));
const need = (cond, msg) => { if (!cond) errors.push(msg); };

const app = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8")).expo;
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

need(app.name && app.slug, "app.json: name and slug are required");
need(/^\d+\.\d+\.\d+$/.test(app.version || ""), "app.json: version must look like 1.2.3");
need(app.version === pkg.version, `app.json version ${app.version} must match package.json version ${pkg.version}`);
need(app.android && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(app.android.package || ""), "app.json: android.package is missing or invalid");
need(Number.isInteger(app.android && app.android.versionCode) && app.android.versionCode > 0, "app.json: android.versionCode must be a positive integer");

for (const rel of [app.icon, app.splash && app.splash.image, app.android.adaptiveIcon && app.android.adaptiveIcon.foregroundImage,
  app.android.adaptiveIcon && app.android.adaptiveIcon.monochromeImage, app.android.googleServicesFile]) {
  if (rel) need(exists(rel), `missing file referenced in app.json: ${rel}`);
}

for (const plugin of app.plugins || []) {
  const [name, options] = Array.isArray(plugin) ? plugin : [plugin, {}];
  if (name.startsWith("./")) need(exists(name) || exists(name + ".js"), `plugin file not found: ${name}`);
  else need(exists(path.join("node_modules", name)), `plugin package not installed: ${name}`);
  for (const sound of (options && options.sounds) || []) need(exists(sound), `notification sound not found: ${sound}`);
  if (options && options.icon) need(exists(options.icon), `plugin icon not found: ${options.icon}`);
  for (const w of (options && options.widgets) || []) if (w.previewImage) need(exists(w.previewImage), `widget preview not found: ${w.previewImage}`);
}

if (app.android.googleServicesFile && exists(app.android.googleServicesFile)) {
  const gs = JSON.parse(fs.readFileSync(path.join(root, app.android.googleServicesFile), "utf8"));
  const pkgs = (gs.client || []).map(c => c.client_info && c.client_info.android_client_info && c.client_info.android_client_info.package_name);
  need(pkgs.includes(app.android.package), `google-services.json has no client for ${app.android.package}`);
}

const envFile = path.join(root, ".env.production");
const env = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
for (const key of ["EXPO_PUBLIC_FIREBASE_API_KEY", "EXPO_PUBLIC_FIREBASE_PROJECT_ID", "EXPO_PUBLIC_FIREBASE_APP_ID", "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"]) {
  need(new RegExp("^" + key + "=\\S+", "m").test(env) || !!process.env[key], `.env.production: ${key} is missing`);
}
const settings = env.split("\n").filter(line => !line.trim().startsWith("#")).join("\n");
need(!/PRIVATE KEY|client_secret/i.test(settings), ".env.production must not contain private keys or OAuth client secrets");

if (errors.length) {
  console.error("Configuration check failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(`Configuration OK: ${app.name} ${app.version} (${app.android.package}, versionCode ${app.android.versionCode}), ${(app.plugins || []).length} plugins checked.`);
