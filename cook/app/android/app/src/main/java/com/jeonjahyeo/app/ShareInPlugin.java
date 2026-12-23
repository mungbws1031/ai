package com.jeonjahyeo.app;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 다른 앱(유튜브)의 공유로 받은 글을 화면(index.html 의 receiveShared)에 넘긴다. */
@CapacitorPlugin(name = "ShareIn")
public class ShareInPlugin extends Plugin {

    static boolean isShare(Intent intent) {
        return intent != null && Intent.ACTION_SEND.equals(intent.getAction());
    }

    /** 앱이 켜질 때(첫 인텐트)와 켜져 있을 때 모두 Capacitor 가 여기로 넘겨 준다. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (!isShare(intent)) return;
        // '최근 앱'에서 다시 열면 예전 공유가 또 온다. 한 번 더 바꾸지 않게 건너뛴다.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        CharSequence text;
        try {
            text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        } catch (RuntimeException e) { // 다른 앱이 이상한 데이터를 보내도 앱이 꺼지지 않게
            return;
        }
        JSObject data = new JSObject();
        data.put("text", text == null ? "" : text.toString());
        notifyListeners("sharedText", data, true); // 화면이 아직 안 떴으면 뜰 때까지 들고 있는다
    }
}
