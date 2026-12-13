set -e
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export NDK_HOME="$ANDROID_HOME/ndk/28.2.13676358"
export GRADLE_USER_HOME="$TMPDIR/opencode/auris-gradle"
export CARGO_TARGET_DIR="$PWD/.cache/s12/target" CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$NDK_HOME/toolchains/llvm/prebuilt/darwin-x86_64/bin/aarch64-linux-android24-clang"
export CC_aarch64_linux_android="$CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER"
export AR_aarch64_linux_android="$NDK_HOME/toolchains/llvm/prebuilt/darwin-x86_64/bin/llvm-ar"
cd apps/auris-app/src-tauri
cargo build --locked --offline --lib --target aarch64-linux-android
work=$(mktemp -d)
rsync -a --exclude='._*' --exclude=.gradle --exclude=build/ gen/android/ "$work/"
cp resources/AURIS-Bridge.zip resources/AURIS-Bridge.manifest.json "$work/app/src/main/assets/resources/"
cd "$work"
ln -sf "$CARGO_TARGET_DIR/aarch64-linux-android/debug/libauris_app.so" app/src/main/jniLibs/arm64-v8a/libauris_app.so
echo "$work"
echo >>app/build.gradle.kts
echo 'tasks.matching { it.name.startsWith("rustBuild") }.configureEach { enabled = false }' >>app/build.gradle.kts
bash gradlew --offline :app:assembleArm64Debug
