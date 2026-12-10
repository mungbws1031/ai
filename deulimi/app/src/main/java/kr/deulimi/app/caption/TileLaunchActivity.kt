package kr.deulimi.app.caption

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import kr.deulimi.app.MainActivity

/** 타일에서 열리는 투명 화면. 화면이 떠 있는 동안 서비스를 켜고 바로 닫힌다 (Android 14 마이크 규칙). */
class TileLaunchActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (CaptionService.start(this) == StartResult.NEED_PERMISSION) {
            val key = CaptionService.missingPermissionKey(this)
            startActivity(
                Intent(this, MainActivity::class.java)
                    .putExtra(MainActivity.EXTRA_OPEN_ONBOARDING, true)
                    .putExtra(MainActivity.EXTRA_FOCUS, key)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
            )
        }
        finish()
    }
}
