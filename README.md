# Qareer

A free Android app that helps people in Nigeria find jobs and apply from their phone, without a laptop. In English and Hausa.

- **Find jobs** from MyJobMag, NGO Job Site, Hot Nigerian Jobs, Jobicy and others, filtered by state.
- **Make a CV and cover letter** for each job from your own details.
- **Fill application forms**: Qareer opens the form, fills what it knows and marks what still needs you. You always press Submit yourself.
- **Help me write this answer**: type a few words and your AI drafts an answer you can edit.

Qareer uses your own AI key: a free one (Google Gemini, Groq, Mistral or OpenRouter), or a paid Claude key if you want better writing. There is no Qareer account. Your details stay on your phone, and your name, phone number, email and address are never sent to the AI.

Made by Halal Numeriq Limited. See the [guide](docs/guide.md), [privacy](docs/privacy.md), [what is new](CHANGELOG.md) and [how to help](CONTRIBUTING.md).

## Get it

Download [Qareer.apk](https://github.com/bawanallahbilyaminu/qareer/releases/latest/download/Qareer.apk) (all phones, Android 7 or newer) or the smaller [Qareer-arm64.apk](https://github.com/bawanallahbilyaminu/qareer/releases/latest/download/Qareer-arm64.apk) (most phones from recent years). Open the file on your phone and allow your browser to install it.

## The browser inside

Job forms open in [GeckoView](https://mozilla.github.io/geckoview/), Mozilla's Firefox engine, on Android 8 or newer. Older and low-memory phones use the phone's own web view. This makes the APK about 170 MB.

## Build

You need JDK 21 and the Android SDK (platform 37.2, build tools 37.0.0). Set `sdk.dir` in `local.properties`, then:

```
./gradlew assembleRelease
./gradlew assembleRelease -Plight   # the small version, with no browser of its own
```

Without a signing key the APK is signed with the standard debug key. To use your own, create `signing.properties` (ignored by git) with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`.

## Test

```
npm i puppeteer-core react@18 react-dom@18 react-select@5 esbuild jquery select2 chosen-js
CHROME=/path/to/chrome ./run-tests.sh
```

The people in the tests are made up. Tests never submit an application to a real employer; please keep it that way.

## Ground rules for changes

- The person presses Submit, never the app.
- Do not try to get around robot checks or site blocks, and follow each site's robots.txt.
- Never commit keys, signing files or anyone's real CV.

## Licence

Qareer is free software under the [GNU General Public License 3.0](LICENSE): use it, change it and share it, and keep the code of any version you share open too.

Licences of the bundled libraries are in `app/src/main/assets/www/vendor/` and `fonts/`.
