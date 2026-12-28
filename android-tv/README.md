# dan-land for Android TV

The dashboard on a TV, built for the Nvidia Shield. Kotlin and Compose for TV. It talks to dan-land's `GET /api/v1/dashboard` for the main rows and dedicated screen endpoints like `GET /api/v1/weather` when pressing a tile to drill in. Design notes and next steps are in [plan/07-android-tv.md](../plan/07-android-tv.md).

![Dashboard on a TV](../docs/screenshots/android-tv-dashboard.png)
![Weather forecast on a TV](../docs/screenshots/android-tv-weather.png)

## Build

You need JDK 21 and an Android SDK with platform 36. Android Studio brings both: open this folder in it, or:

```sh
echo "sdk.dir=/path/to/android-sdk" > local.properties   # on Windows, write C\:/path/to/android-sdk
./gradlew assembleDebug
```

The APK lands in `app/build/outputs/apk/debug/app-debug.apk`.

## Put it on a Shield

1. On the Shield: **Settings → Device Preferences → About**, press **Build** seven times. Then under **Developer options**, turn on **Network debugging**. It shows the address to connect to.
2. From the computer (`adb` is in the SDK's `platform-tools`):

   ```sh
   adb connect <shield-ip>:5555   # accept the prompt on the TV
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

3. Open **dan-land** from the apps row and enter the address you use in a browser. To skip typing with the remote, run `adb shell input text "<address>"` while the field is selected.
4. Turn **Network debugging** off again when you're done.

Build updates on the same computer: Android only accepts an update signed with the same key, and the debug key is per computer. From another one, uninstall first.

## Test

```sh
./gradlew recordRoborazziDebug
```

This runs the app in a simulated 1080p TV against a fake server, pressing remote-control keys. No emulator needed. Screenshots go to `app/build/outputs/roborazzi`.
