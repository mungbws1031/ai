package app.feedsaver;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.widget.Toast;
import app.feedsaver.core.Platform;
import app.feedsaver.core.Report;

/** 마지막 저장 오류. 오류 창을 닫은 뒤에도 앱 첫 화면에서 복사할 수 있게 폰 안에 하나만 남긴다. */
final class LastError {
    private static final String KEY = "report";

    private LastError() {}

    static void save(Context c, String shared, String message) {
        String report = Report.text(version(c), Build.VERSION.RELEASE, Session.loggedIn(Platform.INSTAGRAM),
                Session.loggedIn(Platform.THREADS), shared, message);
        prefs(c).edit().putString(KEY, report).apply();
    }

    static void clear(Context c) {
        prefs(c).edit().remove(KEY).apply();
    }

    static boolean exists(Context c) {
        return prefs(c).contains(KEY);
    }

    static void copy(Context c) {
        ClipboardManager cm = c.getSystemService(ClipboardManager.class);
        String report = prefs(c).getString(KEY, null);
        if (cm == null || report == null) return;
        cm.setPrimaryClip(ClipData.newPlainText("피드세이버 오류", report));
        Toast.makeText(c, "복사했어요. 채팅창에 붙여넣어 주세요.", Toast.LENGTH_LONG).show();
    }

    static String version(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "?";
        }
    }

    private static android.content.SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("last_error", Context.MODE_PRIVATE);
    }
}
