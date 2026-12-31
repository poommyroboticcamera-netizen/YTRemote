# Beam Web

Open https://beam-yt-remote.pgt1906.chatgpt.site/ in a modern browser on the playback device and keep it foregrounded. Use another phone’s camera to scan the QR code, or enter the 8-digit code at /remote and approve the matching challenge on the display. Neither device requires an app. A browser that allows embedded YouTube playback is required. You may need to press Play once on the display. One controller per display. If browser storage is unavailable, use the current session and pair again after closing it.

Android uses its existing in-app YouTube search and system feed picker. Browser search covers the Beam metadata catalog and direct YouTube links. The catalog is loaded on the phone via a worker. The Android and desktop sources are in the parent directory. To update the Android release, verify its signature and change the versioned APK name in assets, scripts/build.mjs, src/worker.js and assets/remote.html. Never store signing credentials here.

From this web directory use Node 24 and run `npm ci`, `npm test`, then `npm run build`. For local development use `npm run dev` and open http://localhost:4173. Downloads fall back to the published releases when the APK is not bundled. Place the matching signed APK under assets/ to bundle it into the worker instead. For deployment via Sites supply your own .openai/hosting.json with the project ID and D1 binding DB. This file is excluded from Git. The local dev script uses SQLite in memory. Production requires a D1 DB binding named DB and the SQL in drizzle. Use HTTPS, same-origin POST and no access logs containing request bodies. Room credentials are generated per device. The QR fragment authorizes control, so do not share screen captures. The device retains the paired remote locally. Ending the room deletes its events and snapshot. Unpaired rooms expire after 30 minutes of inactivity. Paired rooms expire after 30 days without the display, or immediately on explicit disconnect. Offline screens do not accept commands. Expired records are cleaned up when new rooms are created.


## Beam 1.9

Open the same player in the same browser profile, or use the same Android app on the display, to resume a pairing. Keep the display foregrounded. The phone stores up to eight paired credentials locally. Forget removes the local credential. Disconnect on the display to revoke it. No playback or queue is restored when the display itself reloads. Old 1.8 displays require one new pairing after upgrading.

Direct control uses WebRTC data only with local ICE candidates and paired HTTPS signaling. No media is sent over the data channel. Standard HTTPS polling remains available when peers cannot connect.

Native Android EQ requires a compatible Android output device running Beam 1.9 in display mode. Only the display user can opt in. The Android WebView does not expose an audio session ID. This mode uses the optional, deprecated system mix effect and can affect other apps. It attempts to restore the prior effect when paused. The EQ is reset at every clip load. Delayed changes for an older playback revision are ignored.


## Desktop browser EQ

On Mac or Windows open the web display in a recent Chrome or Edge. Click **เปิด EQ** and use the second window to select the **Beam • จอเล่นวิดีโอ** tab with tab audio enabled. The display registers an ephemeral capture handle for its own origin. The helper rejects other sources and disables the video track. The media stays in this window. No audio or video is recorded or transported to the remote. The helper plays the Web Audio output outside the source tab to prevent feedback. The original tab requests local audio suppression.

Keep both windows open. Adjust the three bands on the paired phone or in the EQ window. Closing the window, changing the captured tab or stopping sharing releases the audio graph. The remote cannot open a capture prompt. Test with browser permissions and a user-owned clip on each target platform. Unsupported browsers keep normal playback.

## Fullscreen playback

Click **เต็มจอ** beside the title on the playback device or press **F** with focus on the Beam page. Press **Esc** to exit. If the browser denies fullscreen, Beam expands the existing player in the current window. Use **ย่อกลับ** to leave this view.

On Mac, Chrome's View menu controls whether the toolbar stays visible in fullscreen. The screen sharing indicator belongs to Chrome while tab audio is shared for EQ. Beam preserves the video aspect ratio and captions.

## Browser search

Typing searches the bundled metadata. If a browser blocks the catalog worker, the remote loads the same index in the page. Retry after a network error with **ลองอีกครั้ง**. Thai search also checks common prefixes like เพลง and คลิป.

For optional online search, enable YouTube Data API v3 in Google Cloud and restrict an API key to that API. Set YOUTUBE_API_KEY as a server secret in the hosting environment, or in the process environment for local development. Keep its value out of source files, browser storage, URLs and logs. A key on a separate LAN player does not configure the hosted site.

When configured, submitting a query from a paired remote uses the official video search endpoint. Local suggestions while typing do not consume API quota. The relay limits requests per IP, and YouTube quota and playback restrictions still apply. Leave the secret unset for local catalog and YouTube link handling only.

## Two-screen playback

Open the player on both devices. Pair the phone with the main display, then select **+ เพิ่มจอ** on the phone and approve the second screen's code or choose a previously paired device. The lead owns the queue. The second player follows the resolved video, transport and playback position, including after a reconnect. It starts muted. Tap **2 จอ** to enable audio or separate the screens. Both pages need to stay open. Independent buffering, browser autoplay rules and ads can cause drift.

Apply the existing migration and then drizzle/0001_screen_pairs.sql in order on a new D1 database. The new table joins two individually authorized rooms. Removing either room also removes the relationship. The second player receives playback metadata without its peer's control keys, queue or WebRTC offer.
