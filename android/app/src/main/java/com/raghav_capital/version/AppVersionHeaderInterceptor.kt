package com.raghav_capital.version

import com.raghav_capital.BuildConfig
import java.io.IOException
import okhttp3.Interceptor
import okhttp3.Response

class AppVersionHeaderInterceptor : Interceptor {
  override fun intercept(chain: Interceptor.Chain): Response {
    if (VersionGateState.isApiBlocked()) {
      throw IOException("API usage blocked due to unsupported app version.")
    }

    val requestWithVersionHeader =
      chain.request().newBuilder()
        .header("X-App-Version", BuildConfig.VERSION_NAME)
        .build()

    return chain.proceed(requestWithVersionHeader)
  }
}
