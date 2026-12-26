# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# Capacitor finds plugins and their @PluginMethod methods by reflection and calls the bridge from JavaScript
# (@JavascriptInterface), so the core and every plugin package stay as they are. Only AndroidX and Kotlin are shrunk.
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
# RevenueCat's Capacitor plugin (found by reflection like the plugins above) and its hybrid layer; the billing library ships its own consumer rules
-keep class com.revenuecat.purchases.capacitor.** { *; }
-keep class com.revenuecat.purchases.hybridcommon.** { *; }
# Sentry's Capacitor plugin (error reports, src/lib/fejl.ts); the Android SDK ships its own consumer rules
-keep class io.sentry.capacitor.** { *; }
-keep class dk.snakkespil.app.** { *; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep the line numbers in crash reports from Play (the mapping file is uploaded with the bundle)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
