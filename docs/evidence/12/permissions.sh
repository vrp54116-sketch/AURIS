set -e
for out in .cache/s12/{mac/debug,target/aarch64-linux-android/debug}/build/tauri/*/out; do
 if [ ! -L "$out/permissions" ]; then
  if [ -d "$out/permissions" ]; then mv "$out/permissions" "$out/failed-permissions"; fi
  ln -s "$(mktemp -d)" "$out/permissions"
 fi
done
