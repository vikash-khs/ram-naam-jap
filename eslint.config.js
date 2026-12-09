// ESLint flat config: Expo's recommended rules for React Native + TypeScript.
const {defineConfig} = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // Build-time Node scripts.
    files: ["scripts/**/*.js", "plugins/**/*.js"],
    languageOptions: {globals: {__dirname: "readonly", require: "readonly", module: "writable", process: "readonly", console: "readonly"}}
  },
  {
    ignores: ["node_modules/**", "android/**", "ios/**", "dist/**", "web-dist/**", ".expo/**", "public/**"]
  }
]);
