package com.raghav_capital.version

data class MaintenanceConfig(
  val isEnabled: Boolean,
  val title: String,
  val message: String,
  val allowBypassVersions: List<String>,
  val estimatedTime: String?
)

data class VersionConfig(
  val latestVersion: String,
  val minSupportedVersion: String,
  val forceUpdate: Boolean,
  val updateUrl: String,
  val maintenance: MaintenanceConfig
)

sealed class VersionDecision {
  data class MaintenanceBlock(val config: MaintenanceConfig) : VersionDecision()
  data class ForceUpdate(val updateUrl: String) : VersionDecision()
  data class OptionalUpdate(val updateUrl: String) : VersionDecision()
  data object Allow : VersionDecision()
}
