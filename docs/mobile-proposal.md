# Emzi mobile plan

Design proposal for Emzi on Android and iPhone. It's meant to settle what the apps need, what it
takes to build them, and roughly what it costs, before any real build starts.

> Status: proposal. Store fees below were checked on Apple's and Google's own pages on Dec 3, 2026. Every other number is an estimate or a placeholder and is labeled that way.

## What the mobile apps are for

The desktop app works well after the call, at a table. During the call, the crew has a phone in a
pocket, not a laptop. The phone app is for the call itself:

1. Start recording in one tap, before or as you reach the patient.
2. Keep recording with the screen locked and the phone in a pocket.
3. Drop marks by voice ("Emzi, mark CPR started") or with big buttons that work with gloves on.
4. Get the timeline on the phone after the call, then finish the report on the phone or move the call to the desktop app.

## Who uses it

- **EMTs and first aid staff at events**, the first users, since that's where the idea comes from.
- **Ambulance crews**, later, if an agency wants to try it alongside its own report system.

Emzi drafts. It doesn't replace an agency's patient care report system.

## What each platform needs

| Need | Android | iPhone |
| --- | --- | --- |
| Record with the screen off | Foreground service of type microphone, with a persistent notification | Audio background mode with an active audio session |
| Speech to text on the phone | whisper.cpp built with the NDK, or the on-device speech recognizer where the phone has one | WhisperKit or whisper.cpp, or Apple's on-device speech recognition |
| Voice marks | Same extractor reads "Emzi, mark" from the transcript after the call. Live wake-word listening is a later phase | Same |
| Storage | App-private storage, encrypted (Room with SQLCipher, or EncryptedFile) | Data protection set to complete, so files are encrypted while locked |
| Move a call to the desktop | Share the JSON backup the web app already reads and writes | Same, through the share sheet |
| Accessibility | TalkBack labels, large text, large touch targets | VoiceOver labels, Dynamic Type, large touch targets |

## Architecture

### Options

1. **Native apps, extractor ported to Kotlin and Swift.** Best recording and background behavior. The extractor (`lib/extract.ts`, `lib/numbers.ts`) is ported twice and checked against the same test cases as the web app.
2. **Native apps, extractor shared by running the TypeScript in a JavaScript engine** (JavaScriptCore on iPhone, QuickJS or a WebView on Android). One extractor for all three apps. Adds an engine to each app.
3. **Cross-platform client (React Native or Flutter).** One codebase. Background recording and on-device Whisper still need native modules on each side.

### Recommendation

**Option 2** to start: native shells for recording, storage and speech, sharing the extractor and the
narrative builder as the same TypeScript the web app runs. That keeps one source of truth for the
rules, which is where most of the fixes will land. If the engine turns out to be a burden, port to
option 1 using the web app's tests as the spec. This is a judgment call, not a measured result.

**No server in the first phases.** Everything stays on the phone, like the desktop app. That keeps
the privacy story simple and removes hosting costs.

### Data

The phone uses the same `Call` shape as the web app's `lib/types.ts`, and the same JSON backup
format, so a call recorded on a phone opens in the desktop app. The models in
`mobile/android/.../model/Models.kt` and `mobile/ios/Emzi/Models/Models.swift` mirror it. The
`CallRecorder`, `Transcriber`, `Extractor` and `CallStore` interfaces are the seams each part fills in.

## Privacy and compliance

- Recordings of patients are sensitive. In the first phases nothing leaves the phone except the one-time speech model download and a backup the user chooses to share.
- Before an agency uses it on real patients, the app and how it's used need a review against HIPAA and that agency's own policies. Adding any cloud sync or backup would raise that bar and would likely need a business associate agreement with the provider. This proposal doesn't settle that, and it needs someone qualified to review it.
- The app should make it clear when it's recording, and follow the agency's rules on consent to record.
- Delete is real: deleting a call removes the audio and the transcript from the phone.

## Phases

| Phase | What ships | Estimate (my estimate, solo developer) |
| --- | --- | --- |
| 0. Shared engine | Extractor and narrative builder running in the JavaScript engine on both platforms, passing the web app's tests | 1 to 2 weeks |
| 1. Record and transcribe, one platform | Background recording, marks, pause, on-device transcription, timeline view | 4 to 6 weeks |
| 2. Edit and report | Speaker tags, editing, patient info, report builder, backup export and import | 3 to 4 weeks |
| 3. Second platform | Same features on the other platform | 4 to 6 weeks |
| 4. Pilot | A small group of event medical staff on practice calls, then fixes | 2 to 3 weeks |
| 5. Live voice marks | Listen for "Emzi, mark" while recording, on the phone | To be scoped after the pilot |

The week counts are rough guesses to compare phases, not a quote.

## Resources

- **People:** one developer for phases 0 to 4. An EMT or medic to review the narrative format, and someone to review the privacy setup before real use.
- **Devices:** at least one recent iPhone and one recent Android phone for speed and battery tests, plus an older or cheaper Android phone, since transcription speed depends on the phone.
- **Accounts:** Apple Developer Program and Google Play Console. No backend account is needed for the first phases.
- **Testing:** new personal Google Play accounts must run a closed test with at least 12 testers opted in for at least 14 days before production access, so the pilot group doubles as that test.

## Budget

| Item | Cost | Source |
| --- | --- | --- |
| Apple Developer Program | $99 per year | Apple's [membership details](https://developer.apple.com/programs/whats-included/) page, checked Dec 3, 2026 |
| Google Play Console registration | $25, one time | Google's [Play Console help](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) page, checked Dec 3, 2026 |
| Hosting | None planned for the first phases, since nothing is stored on a server | Design choice |
| Speech model | Placeholder: expected free to use, open model downloaded to the phone. Check the model's license before shipping | Estimate |
| Test devices | Placeholder: to price, or borrow | To be priced |
| Privacy and compliance review | Placeholder: to price before any use on real patients | To be priced |
| Developer time | Phases above, times a rate to be set | Placeholder |

Store fees are the only confirmed figures. The rest needs real quotes before this is used to ask for money.

## Risks

- **Transcription speed and battery.** Running Whisper on a phone is slow on older phones. The fast model may be the only practical one there.
- **Noise.** Crowds, sirens and radio traffic hurt accuracy. Typed fixes and the voice marks matter more on mobile.
- **Background recording limits.** Both platforms can stop background work. Needs testing on several phones and OS versions.
- **Store review.** Apps that record audio in the background get close review, and need a clear reason and notice.
- **Compliance.** Use on real patients depends on the review above.

## Open questions

1. Share the TypeScript extractor through a JavaScript engine, or port it?
2. Which speech engine on each platform: Whisper on both, or each platform's own recognizer?
3. Is a phone-to-desktop move by file share enough, or is sync worth the privacy cost later?
4. Which group of event medical staff would pilot it, and on practice calls only?
5. Who reviews the privacy and compliance setup before real use?
