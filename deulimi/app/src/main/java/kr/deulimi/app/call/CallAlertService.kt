package kr.deulimi.app.call

import android.app.Notification
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import kr.deulimi.app.Channels

/**
 * 전화가 울리는 동안 프로세스를 붙들어 두는 짧은 포그라운드 서비스.
 * 알림(📞 {이름} 전화)은 컨트롤러가 만든 것을 그대로 쓴다. 끝내는 일은 [CallAlertController.stop]이 한다.
 */
class CallAlertService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val n = CallAlertController.foregroundNotification
            ?: Notification.Builder(this, Channels.MISSED)
                .setSmallIcon(android.R.drawable.sym_call_incoming)
                .setContentTitle("📞 전화")
                .build()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(CallAlertController.NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
        } else {
            startForeground(CallAlertController.NOTIFICATION_ID, n)
        }
        if (!CallAlertController.isActive) {
            // 시작하는 사이에 전화가 이미 끝났다.
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    /** 짧은 서비스 제한 시간(약 3분)이 다 됐다. */
    override fun onTimeout(startId: Int, fgsType: Int) {
        CallAlertController.stop(this)
        stopSelf()
    }

    override fun onTimeout(startId: Int) {
        onTimeout(startId, 0)
    }
}
