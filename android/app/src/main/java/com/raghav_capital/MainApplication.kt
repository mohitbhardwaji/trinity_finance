package com.raghav_capital

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.microsoft.codepush.react.CodePush
import com.microsoft.codepush.react.ReactHostHolder
import com.raghav_capital.BuildConfig

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    val packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        }
    val jsBundleFilePath =
        if (BuildConfig.DEBUG) {
          null
        } else {
          CodePush.getJSBundleFile()
        }
    val host =
        getDefaultReactHost(
          context = applicationContext,
          packageList = packageList,
          jsBundleFilePath = jsBundleFilePath,
          useDevSupport = BuildConfig.DEBUG,
        )
    CodePush.setReactHost(
        object : ReactHostHolder {
          override fun getReactHost(): ReactHost = host
        },
    )
    host
  }

  override fun onCreate() {
    super.onCreate()
    ensureDefaultNotificationChannel()
    loadReactNative(this)
  }

  /**
   * Default FCM / system notification channel using [R.raw.notification_sound].
   * OneSignal: also set Android notification sound to `notification_sound` (no extension) in the
   * dashboard or payload so delivered notifications reference the same raw resource.
   */
  private fun ensureDefaultNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val channelId = getString(R.string.default_notification_channel_id)
    val manager = getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(channelId) != null) return

    // Previous channel id (immutable sound); remove so users aren’t stuck on a silent/default channel.
    manager.deleteNotificationChannel("raghav_capital_push")

    val soundUri =
      Uri.parse("android.resource://$packageName/${R.raw.notification_sound}")
    val attrs =
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    val channel =
      NotificationChannel(
          channelId,
          getString(R.string.default_notification_channel_name),
          NotificationManager.IMPORTANCE_HIGH,
        )
        .apply {
          description = getString(R.string.default_notification_channel_description)
          setSound(soundUri, attrs)
          enableVibration(true)
        }

    manager.createNotificationChannel(channel)
  }
}
