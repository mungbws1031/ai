package kr.deulimi.app

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat

data class PermissionItem(
    val key: String,
    val title: String,
    val granted: Boolean,
    val openSettings: (Context) -> Unit,
    /** 일반(런타임) 권한이면 그 이름. 설정 화면으로 보내야 하면 null. */
    val runtimePermission: String? = null,
)

object Permissions {
    /** "전화 알림 켜짐"에 꼭 필요한 항목. */
    val callAlertKeys = setOf(
        "phone_state", "call_log", "notifications", "overlay", "dnd", "battery",
    )

    fun status(context: Context): List<PermissionItem> {
        val pkgUri = Uri.parse("package:${context.packageName}")
        fun runtime(key: String, title: String, perm: String) = PermissionItem(
            key, title,
            context.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED,
            { c -> c.startActivity(appDetails(c)) },
            perm,
        )
        val nm = context.getSystemService(NotificationManager::class.java)
        val pm = context.getSystemService(PowerManager::class.java)
        return listOf(
            runtime("mic", "마이크", Manifest.permission.RECORD_AUDIO),
            runtime("phone_state", "전화 상태", Manifest.permission.READ_PHONE_STATE),
            runtime("call_log", "통화 기록", Manifest.permission.READ_CALL_LOG),
            runtime("contacts", "연락처", Manifest.permission.READ_CONTACTS),
            runtime("notifications", "알림 보내기", Manifest.permission.POST_NOTIFICATIONS),
            PermissionItem(
                "overlay", "다른 앱 위에 표시", Settings.canDrawOverlays(context),
                { c -> c.startActivity(newTask(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri))) },
            ),
            PermissionItem(
                "listener", "알림 접근",
                NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName),
                { c -> c.startActivity(newTask(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))) },
            ),
            PermissionItem(
                "dnd", "방해금지 무시", nm.isNotificationPolicyAccessGranted,
                { c -> c.startActivity(newTask(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))) },
            ),
            PermissionItem(
                "battery", "배터리 최적화 제외", pm.isIgnoringBatteryOptimizations(context.packageName),
                { c ->
                    c.startActivity(
                        newTask(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkgUri)),
                    )
                },
            ),
        )
    }

    /** 필수 권한이 모두 켜져 있으면 true. */
    fun callAlertOn(items: List<PermissionItem>): Boolean =
        items.filter { it.key in callAlertKeys }.all { it.granted }

    private fun appDetails(c: Context) = newTask(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${c.packageName}")),
    )

    private fun newTask(i: Intent) = i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
