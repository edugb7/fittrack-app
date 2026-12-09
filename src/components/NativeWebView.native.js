/**
 * The real WebView, resolved only for native builds.
 *
 * <p>See `NativeWebView.js`: this file is what Metro picks for iOS/Android, so
 * `react-native-webview` never enters the web bundle.</p>
 */
let WebView = null;
try {
  // eslint-disable-next-line global-require
  WebView = require('react-native-webview').WebView;
} catch {
  WebView = null;
}

export default WebView;
