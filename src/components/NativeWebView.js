/**
 * `react-native-webview` is a native-only dependency.
 *
 * <p>Metro bundles every `require` it can see, even one guarded by
 * `Platform.OS !== 'web'`, so the library used to be shipped to browsers that
 * can never run it. The platform-specific file next to this one is resolved by
 * Metro at build time: web gets this empty module, native gets the real one.</p>
 */
export default null;
