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
    companion object {
        /**
         * startForeground까지 마친 상태인가 (메인 스레드에서 읽고 쓴다).
         * 아직 아니면 컨트롤러는 stopService를 부르지 않는다. 포그라운드가 되기 전에 서비스를 멈추면
         * "startForegroundService() did not then call startForeground()"로 앱이 꺼지기 때문이다.
         * 그때는 onStartCommand가 [CallAlertController.isActive]가 꺼진 것을 보고 스스로 멈춘다.
         */
        @Volatile
        var inForeground = false
            private set
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val n = CallAlertController.foregroundNotification
            ?: Notification.Builder(this, Channels.MISSED)
                .setSmallIcon(android.R.drawable.sym_call_incoming)
                .setContentTitle("📞 전화")
                .build()
        // startForegroundService로 불렸으니 꼭 startForeground를 불러야 한다. 늦은 포그라운드 제한 등으로
        // 예외가 나면 앱이 꺼지지 않게 잡고, 컨트롤러의 "서비스 거절" 경로(알림 직접 띄우기 + 통화 상태 지켜보기)로 넘긴다.
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(CallAlertController.NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
            } else {
                startForeground(CallAlertController.NOTIFICATION_ID, n)
            }
            inForeground = true
        } catch (e: Exception) { // ForegroundServiceStartNotAllowedException, SecurityException 등
            inForeground = false
            CallAlertController.onServiceRefused(this)
            stopSelf()
            return START_NOT_STICKY
        }
        if (!CallAlertController.isActive) {
            // 시작하는 사이에 전화가 이미 끝났다 (컨트롤러는 아직 포그라운드가 아니어서 stopService를 부르지 않았다).
            inForeground = false
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        inForeground = false
        super.onDestroy()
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
