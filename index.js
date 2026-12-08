import {Platform} from "react-native";
import {registerRootComponent} from "expo";
import App from "./src/App";

if (Platform.OS === "android") {
  // The home-screen widget renders in a background task, so its handler is registered at startup.
  const {registerWidgetTaskHandler} = require("react-native-android-widget");
  const {widgetTaskHandler} = require("./src/widget/taskHandler");
  registerWidgetTaskHandler(widgetTaskHandler);
}

registerRootComponent(App);
