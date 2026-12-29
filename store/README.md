# Store listing

The text and pictures for a store are in `fastlane/metadata/android/en-US/`. The jobs, firms and person in the pictures are made up.

Make the pictures again after the screens change:

    NODE_PATH=<packages> node store/pictures.js <logo.svg> <folder>

Google Play wants an app bundle, without the app's own update check:

    ./gradlew bundleRelease -Pplay
