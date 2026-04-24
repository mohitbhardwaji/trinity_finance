package com.raghav_capital.version

import java.util.concurrent.atomic.AtomicBoolean

object VersionGateState {
  private val apiBlocked = AtomicBoolean(false)

  fun setApiBlocked(blocked: Boolean) {
    apiBlocked.set(blocked)
  }

  fun isApiBlocked(): Boolean = apiBlocked.get()
}
