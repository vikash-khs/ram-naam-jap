/**
 * Expo config plugin (applied during `expo prebuild`):
 *  1. MainActivity gets android:showWhenLocked="true" so the app can stay visible over the lock screen.
 *  2. MainActivity forwards volume-key presses to JS as the "volumeKeyJap" event, but ONLY while the
 *     device is locked (keyguard showing). When unlocked, volume keys behave normally.
 */
const {withAndroidManifest, withMainActivity} = require("expo/config-plugins");

const IMPORTS = [
  "android.app.KeyguardManager",
  "android.content.Context",
  "android.view.KeyEvent",
  "com.facebook.react.ReactApplication",
  "com.facebook.react.modules.core.DeviceEventManagerModule"
];

const METHODS = `
  private fun japVolumeKey(keyCode: Int): Boolean =
    keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN

  private fun japKeyguardLocked(): Boolean {
    val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    return km.isKeyguardLocked
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (japVolumeKey(keyCode) && japKeyguardLocked()) {
      if ((event?.repeatCount ?: 0) == 0) {
        val ctx = (application as ReactApplication).reactHost?.currentReactContext
        ctx?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          ?.emit("volumeKeyJap", null)
      }
      return true
    }
    return super.onKeyDown(keyCode, event)
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
    if (japVolumeKey(keyCode) && japKeyguardLocked()) return true
    return super.onKeyUp(keyCode, event)
  }
`;

module.exports = function withLockScreenJap(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    const main = (app.activity || []).find((a) => a.$["android:name"] === ".MainActivity");
    if (main) main.$["android:showWhenLocked"] = "true";
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    if (cfg.modResults.language !== "kt") {
      throw new Error("withLockScreenJap: expected a Kotlin MainActivity");
    }
    let src = cfg.modResults.contents;
    if (src.includes("volumeKeyJap")) return cfg; // already applied
    const missing = IMPORTS.filter((i) => !src.includes("import " + i));
    src = src.replace(/(package [^\n]+\n)/, "$1\n" + missing.map((i) => "import " + i).join("\n") + "\n");
    const end = src.lastIndexOf("}");
    src = src.slice(0, end) + METHODS + "}\n";
    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
};
