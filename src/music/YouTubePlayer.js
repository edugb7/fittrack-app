import React from 'react';
import { Platform, View } from 'react-native';
import NativeWebView from '../components/NativeWebView';

/**
 * Origin sent to YouTube so it accepts the embed.
 *
 * <p>Hardcoding the deployment host broke the player the moment the site moved
 * domain: YouTube rejects the embed ("Error 153") when the declared origin does
 * not match the page. On web the real origin is available at runtime.</p>
 */
const WEB_ORIGIN =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'https://fittrack-app.onrender.com';

/**
 * Inline YouTube player.
 *
 * On native the video is loaded inside an HTML wrapper with
 * `baseUrl: https://www.youtube.com`; without that referer YouTube rejects
 * the embed ("Error 153" / black player) inside a plain WebView.
 */
export default function YouTubePlayer({ id, style }) {
  if (!id) return null;

  // The id ends up inside an HTML document that the WebView executes with
  // JavaScript enabled and a wildcard origin whitelist, so an id coming from a
  // URL or an API payload could inject a <script>. Only the real YouTube id
  // alphabet is accepted; anything else renders nothing.
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(String(id))) return null;

  if (Platform.OS === 'web') {
    return (
      <View style={style}>
        <iframe
          title="YouTube"
          src={`https://www.youtube.com/embed/${id}?rel=0&playsinline=1&origin=${encodeURIComponent(WEB_ORIGIN)}`}
          style={{ width: '100%', height: '100%', border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </View>
    );
  }

  if (!NativeWebView) return null;

  const html = `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <style>
      html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
      iframe { display: block; width: 100%; height: 100%; border: 0; }
    </style>
  </head>
  <body>
    <iframe
      src="https://www.youtube.com/embed/${id}?rel=0&playsinline=1&modestbranding=1&enablejsapi=1"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  </body>
</html>`;

  return (
    <NativeWebView
      style={style}
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://www.youtube.com' }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      setSupportMultipleWindows={false}
    />
  );
}
