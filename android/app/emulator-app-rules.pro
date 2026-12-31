# Only for the build that the emulator starts, never for the release.
# The tests run inside the app and share these with it: what the app does not need itself would be missing for them.
# Everything else is shrunk as in the release. Do not add classes of the app or of a library that only the app uses.
-keep class kotlin.** { *; }
-keep class androidx.tracing.Trace { *; }
