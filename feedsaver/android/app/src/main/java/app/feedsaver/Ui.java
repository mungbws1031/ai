package app.feedsaver;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** 코드로 화면을 만들 때 쓰는 작은 도우미 (색은 res/values, values-night 의 colors.xml 과 같은 값). */
final class Ui {
    final Context c;
    final boolean dark;
    final int bg, surface, ink, muted, line, accent, ok, warn;

    Ui(Context c) {
        this.c = c;
        dark = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        bg = dark ? 0xFF151413 : 0xFFF6F4F0;
        surface = dark ? 0xFF201F1D : 0xFFFFFFFF;
        ink = dark ? 0xFFF2EFEA : 0xFF1D1B19;
        muted = dark ? 0xFFA49E95 : 0xFF6B665F;
        line = dark ? 0xFF34312D : 0xFFE4E0D9;
        accent = dark ? 0xFF7C9BFF : 0xFF2E5BE6;
        ok = dark ? 0xFF4ADE80 : 0xFF1F8A4C;
        warn = dark ? 0xFFFB923C : 0xFFC2410C;
    }

    int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v,
                c.getResources().getDisplayMetrics()));
    }

    LinearLayout column(int padH, int padV) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(dp(padH), dp(padV), dp(padH), dp(padV));
        return l;
    }

    LinearLayout card() {
        LinearLayout l = column(18, 16);
        l.setBackground(rounded(surface, line, 16));
        return l;
    }

    GradientDrawable rounded(int fill, int stroke, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        if (stroke != 0) d.setStroke(dp(1), stroke);
        return d;
    }

    TextView text(CharSequence s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.2f);
        if (bold) t.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        return t;
    }

    Button button(String label, boolean primary) {
        Button b = new Button(c);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        b.setTextColor(primary ? 0xFFFFFFFF : accent);
        b.setBackground(primary ? rounded(accent, 0, 12) : rounded(0x00000000, line, 12));
        b.setMinHeight(dp(48));
        b.setStateListAnimator(null);
        b.setGravity(Gravity.CENTER);
        return b;
    }

    LinearLayout.LayoutParams matchWrap(int topDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(topDp);
        return p;
    }
}
