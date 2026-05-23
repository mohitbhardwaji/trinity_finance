package com.raghav_capital.version

import android.util.Log
import com.raghav_capital.BuildConfig
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

/**
 * Loads the same row as JS:
 * `supabase.from("app_config").select("*").single()` -> full row; version fields may be top-level
 * or nested under `config`.
 */
class VersionCheckService(
  private val client: OkHttpClient =
    OkHttpClient.Builder()
      .addInterceptor(AppVersionHeaderInterceptor())
      .build()
) {
  interface Callback {
    fun onSuccess(config: VersionConfig)
    fun onFailure(error: Throwable)
  }

  fun fetchConfig(callback: Callback) {
    val base = BuildConfig.SUPABASE_URL.trimEnd('/')
    val url = "$base/rest/v1/app_config?select=*&limit=1"
    val key = BuildConfig.SUPABASE_ANON_KEY

    val request =
      Request.Builder()
        .url(url)
        .get()
        .header("Accept", "application/json")
        .header("apikey", key)
        .header("Authorization", "Bearer $key")
        .build()

    Thread {
      try {
        val response = client.newCall(request).execute()
        val bodyString = response.body?.string().orEmpty()
        if (!response.isSuccessful) {
          Log.e(
            TAG,
            "app_config HTTP ${response.code} body=${bodyString.take(500)}"
          )
          callback.onFailure(
            IllegalStateException("app_config request failed: HTTP ${response.code}")
          )
          return@Thread
        }

        if (bodyString.isBlank()) {
          Log.e(TAG, "app_config empty body")
          callback.onFailure(IllegalStateException("Empty app_config response"))
          return@Thread
        }

        logChunked(Log.INFO, "$TAG:raw", bodyString)
        val config = parseAppConfigTableResponse(bodyString)
        Log.i(TAG, "parsed VersionConfig: $config")
        callback.onSuccess(config)
      } catch (error: Throwable) {
        Log.e(TAG, "app_config parse or network failed", error)
        callback.onFailure(error)
      }
    }.start()
  }

  private fun logChunked(priority: Int, tag: String, message: String) {
    val max = 3500
    if (message.length <= max) {
      Log.println(priority, tag, message)
      return
    }
    var i = 0
    var part = 0
    while (i < message.length) {
      val end = minOf(i + max, message.length)
      Log.println(priority, tag, "[${part++}] ${message.substring(i, end)}")
      i = end
    }
  }

  private fun parseAppConfigTableResponse(body: String): VersionConfig {
    val trimmed = body.trimStart()
    val row: JSONObject =
      if (trimmed.startsWith("[")) {
        val rows = JSONArray(body)
        if (rows.length() == 0) {
          throw IllegalStateException("app_config has no rows")
        }
        rows.getJSONObject(0)
      } else {
        JSONObject(body)
      }

    val root = versionRootFromRow(row)
    return parseVersionConfigJson(root)
  }

  private fun hasVersionShape(o: JSONObject): Boolean {
    return o.has("maintenance") || o.has("latestVersion") || o.has("latest_version")
  }

  private fun versionRootFromRow(row: JSONObject): JSONObject {
    if (row.has("config") && !row.isNull("config")) {
      val nested: JSONObject? =
        when (val c = row.get("config")) {
          is JSONObject -> c
          is String ->
            if (c.isBlank()) {
              null
            } else {
              JSONObject(c)
            }
          else -> null
        }
      if (nested != null && hasVersionShape(nested)) {
        return nested
      }
    }
    return row
  }

  private fun parseVersionConfigJson(root: JSONObject): VersionConfig {
    val maintenanceJson = root.getJSONObject("maintenance")
    val bypassArray =
      maintenanceJson.optJSONArray("allow_bypass_versions")
        ?: maintenanceJson.optJSONArray("allowBypassVersions")
    val bypassVersions = mutableListOf<String>()

    if (bypassArray != null) {
      for (i in 0 until bypassArray.length()) {
        bypassVersions.add(bypassArray.optString(i))
      }
    }

    val maintenanceEnabled =
      if (maintenanceJson.has("is_enabled")) {
        maintenanceJson.optBoolean("is_enabled", false)
      } else {
        maintenanceJson.optBoolean("isEnabled", false)
      }

    val estimatedTimeRaw =
      maintenanceJson.optString("estimated_time", "")
        .ifBlank { maintenanceJson.optString("estimatedTime", "") }

    val maintenance =
      MaintenanceConfig(
        isEnabled = maintenanceEnabled,
        title = maintenanceJson.optString("title", "Under Maintenance"),
        message = maintenanceJson.optString("message", "Please try again later."),
        allowBypassVersions = bypassVersions,
        estimatedTime = estimatedTimeRaw.takeIf { it.isNotBlank() }
      )

    val latestVersion =
      root.optString("latest_version", "")
        .ifBlank { root.optString("latestVersion", BuildConfig.VERSION_NAME) }
    val minSupportedVersion =
      root.optString("min_supported_version", "")
        .ifBlank { root.optString("minSupportedVersion", BuildConfig.VERSION_NAME) }
    val updateUrl =
      root.optString("update_url", "").ifBlank { root.optString("updateUrl", "") }
    val forceUpdate =
      if (root.has("force_update")) {
        root.optBoolean("force_update", false)
      } else {
        root.optBoolean("forceUpdate", false)
      }

    return VersionConfig(
      latestVersion = latestVersion,
      minSupportedVersion = minSupportedVersion,
      forceUpdate = forceUpdate,
      updateUrl = updateUrl,
      maintenance = maintenance
    )
  }

  private companion object {
    private const val TAG = "AppConfig"
  }
}
