// ESLint flat config: Expo's recommended rules for React Native + TypeScript.
const {defineConfig} = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // The "@expo/vector-icons" barrel bundles every icon font (about 4 MB in the APK); import one family instead.
    files: ["src/**/*.{ts,tsx}", "index.js"],
    rules: {"no-restricted-imports": ["error", {paths: [{name: "@expo/vector-icons", message: "Import one icon family, e.g. @expo/vector-icons/Ionicons."}]}]}
  },
  {
    // Build-time Node scripts.
    files: ["scripts/**/*.js", "plugins/**/*.js"],
    languageOptions: {globals: {__dirname: "readonly", require: "readonly", module: "writable", process: "readonly", console: "readonly"}}
  },
  {
    ignores: ["node_modules/**", "android/**", "ios/**", "dist/**", "web-dist/**", ".expo/**", "public/**"]
  }
]);
