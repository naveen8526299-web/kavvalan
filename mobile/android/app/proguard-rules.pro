# Keep Gson DTOs and Room entities safe under R8 release shrinking
-keep class app.kaaval.data.remote.** { *; }
-keep class app.kaaval.data.local.** { *; }
-keepattributes Signature, *Annotation*
