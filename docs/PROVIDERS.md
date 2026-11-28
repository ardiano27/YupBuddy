# Provider configuration (YupBuddy)

The app has three independent provider slots: **speech-to-text (STT)**, **translation**, and
**text-to-speech (TTS)**. Each is selected at build time from a public endpoint URL. No API key
is ever placed in frontend code: `VITE_*` variables are compiled into the browser bundle and are
readable by anyone who opens the site. Keys belong on the backend that serves the endpoint.

## Quick start

Create `.env.local` in the project root (never commit it):

```dotenv
VITE_STT_ENDPOINT=https://your-backend.example.com/api/stt
VITE_TRANSLATE_ENDPOINT=https://your-backend.example.com/api/translate
VITE_TTS_ENDPOINT=https://your-backend.example.com/api/tts
```

All three are optional. Leave one unset and the app uses its honest local fallback for that slot:

| Slot | Endpoint set | Endpoint not set |
| --- | --- | --- |
| STT | Recorded audio is uploaded to your endpoint | Web Speech API while recording, when the browser offers it; otherwise **transcription is reported as not configured** |
| Translation | Text sent to your endpoint | Offline phrase set (~18 phrases); unmatched text is reported as **no match**, never fabricated |
| TTS | Audio returned by your endpoint is played | Browser `speechSynthesis` (real synthesis; voice packs depend on the OS) |

Restart the dev server / rebuild after changing env values. The Settings → Providers card and the
"Providers & setup" guide show exactly which providers are active in the built bundle.

## Contracts

### `VITE_STT_ENDPOINT`

```
POST <endpoint>?lang=en-US        # or zh-CN; query param is URL-encoded
Content-Type: audio/webm (or audio/mp4, matching the recorded blob)
Body: raw recorded audio bytes

200 { "text": "recognised transcription" }
```

The frontend guards uploads at **10 MB** and recordings at **60 seconds**. Anything else returns an
HTTP error that the UI displays verbatim. Your server should validate the content type, enforce its
own size limit, and avoid retaining audio after transcription unless you have explicit consent.

### `VITE_TRANSLATE_ENDPOINT`

```
POST <endpoint>
Content-Type: application/json
{ "text": "source sentence", "source": "en" | "zh", "target": "zh" | "en" }

200 { "translation": "target sentence", "pinyin": "optional tone-marked pinyin" }
```

`pinyin` is optional. The app keeps `en` and `zh` fields distinct in history and Merchant View in
both translation directions. Empty translations, non-200 responses and network failures are shown
as errors.

### `VITE_TTS_ENDPOINT`

```
POST <endpoint>
Content-Type: application/json
{ "text": "sentence to speak", "lang": "zh-CN" | "en-US", "rate": 1.0 }

200 <audio bytes>    # audio/webm, audio/mp3, audio/wav — any browser-playable type
```

If the HTTP endpoint fails, playback falls back to browser `speechSynthesis` (also real synthesis).
Temporary object URLs are revoked on replacement; audio is not written to disk by this app.

## CORS and security

- Allow your site's origin on each endpoint (`Access-Control-Allow-Origin`) and handle `OPTIONS`
  preflight for JSON requests.
- Terminate TLS on the backend. Microphone access additionally requires **HTTPS or localhost**
  (`window.isSecureContext`); the UI states this explicitly when unavailable.
- Endpoint URLs are public. Authenticate requests server-side (session cookie, signed token, or
  rate limiting) if the endpoint must not be open to the world. Do not put those secrets in `VITE_*`.
- The browser sends audio/text directly to the configured endpoint. This app has no server of its
  own and stores no audio; history stays in `localStorage` on the device.

## Choosing providers for mainland China

Do not assume a global provider is reachable from mainland China. Evaluate latency, price, ICP and
data-residency requirements for your deployment before choosing:

- **Tencent Cloud** (ASR / TMT), **Baidu** (speech / translation), **Alibaba Cloud**, and **Youdao**
  are commonly considered for mainland deployments because they have domestic endpoints. Confirm
  current availability and terms with each vendor — this repository does **not** claim a working
  integration with any of them until you configure and test your own backend.
- The browser Web Speech API in Chromium often depends on Google speech servers, which are
  frequently unreachable in mainland China. The UI handles this honestly: with no endpoint and no
  working recognizer, it reports that transcription is not configured instead of showing fake text.
- A self-hosted STT engine behind your own domestic endpoint is also supported by the raw-audio
  contract above.

## Verification checklist

1. Set one endpoint at a time and rebuild. Confirm the Providers card reports it as connected.
2. Grant microphone permission on a user action; confirm the state badge moves through
   requesting → recording → processing → recognizing → translating → completed.
3. Deny permission and confirm the "Permission denied" state and retry path.
4. Check the captured-audio preview plays back the real recording.
5. Force a 500 response from a stub endpoint and confirm the error is displayed (not hidden).
6. Unset all endpoints and confirm there is no fabricated transcript or translation anywhere.
