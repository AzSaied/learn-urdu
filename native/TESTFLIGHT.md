# Getting the iPhone app to friends and family
Nothing here has been sent to Apple. Checked against Apple's help pages on 2026-12-27.

## What Apple asks for
- Membership of the Apple Developer Program: 99 US dollars a year, charged in local currency. A third-party guide gives £78.99 in the UK; the checkout shows the real price.
- To join: an Apple Account with two-factor authentication, being of legal age, your legal name, and your own card. Apple may ask for photo ID.
- If the app goes on the public App Store, that legal name is shown as the seller.

## The route: TestFlight
1. Join the programme. 2. Create the app record in App Store Connect with the bundle id `app.learnurdu` (change it in the Xcode project if it is taken). 3. Upload a build. 4. Apple reviews the first build. 5. Turn on the public link and send it to people. They install Apple's free TestFlight app, then Learn Urdu.
- Up to 10,000 people by link. Each build stops working after 90 days, so a new one has to go up before then.
- From April 2027, uploads must be built with the iOS 27 SDK (Xcode 27), which this project already uses on GitHub's Macs.
- The App Store itself has no 90-day limit but a stricter review. Guideline 4.2 (an app must offer more than a web page) is the main risk.

## Text to paste
**Beta description:** Learn Urdu from scratch by listening and speaking. Over 1,000 common words in small levels, a grammar track for each tense, short tests, and practice you can repeat. Every line is shown in Roman letters and Urdu script and can be heard aloud. It works without the internet.

**What to test:** Play some words and sentences and tell us if any sound wrong. Try the microphone. Close the app, open it again, and check your progress is still there.

**Notes for the reviewer:** No account or sign-in. All lessons and sound are inside the app and it makes no network requests. The microphone is used only when the learner taps it, to record a line and play it back beside the voice. The recording stays in memory on the phone and is never sent or saved. The voice is computer-made.

**Privacy answers:** Data not collected. No tracking. **Encryption:** none beyond what iOS provides (already declared in Info.plist).
