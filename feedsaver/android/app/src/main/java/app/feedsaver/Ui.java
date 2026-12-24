package app.feedsaver;

import android.content.Context;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.text.LineBreakConfig;
import android.os.Build;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * 코드로 화면을 만들 때 쓰는 도우미. 모든 화면은 '노란 사진 봉투'에 사진을 넣고 꺼내는 모습으로 맞춘다.
 * (bg·accent 는 res/values, values-night 의 colors.xml 과 같은 값)
 */
final class Ui {
    /** 봉투와 그 위의 글자·버튼 색. 봉투는 밝은 색이라 어두운 화면에서도 글자는 남색 그대로 쓴다. */
    static final int NAVY = 0xFF1B2440;
    static final int NAVY_SOFT = 0xFF4D4A45;

    /** 제목 글꼴(Bagel Fat One). 앱 안 문구에 쓰는 글자만 담겨 있고, 없는 글자는 폰 글꼴로 보인다. */
    static Typeface display;

    final Context c;
    final boolean dark;
    final int bg, ink, muted, line, pocket, ok;

    Ui(Context c) {
        this.c = c;
        dark = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        bg = dark ? 0xFF141A2E : 0xFFF0F3FA;
        ink = dark ? 0xFFF1F3FA : NAVY;
        muted = dark ? 0xFFA9B1C9 : 0xFF59627D;
        line = dark ? 0xFF39425E : 0xFFCBD2E3;
        pocket = dark ? 0xFFF7BF3A : 0xFFFFCB3C;
        ok = dark ? 0xFF6FD6A0 : 0xFF17744E;
        if (display == null) {
            try {
                display = Typeface.createFromAsset(c.getAssets(), "title.ttf");
            } catch (RuntimeException e) {
                display = Typeface.DEFAULT_BOLD;
            }
        }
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

    GradientDrawable rounded(int fill, int stroke, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        if (stroke != 0) d.setStroke(dp(1.5f), stroke);
        return d;
    }

    TextView text(CharSequence s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.2f);
        if (Build.VERSION.SDK_INT >= 33) t.setLineBreakWordStyle(LineBreakConfig.LINE_BREAK_WORD_STYLE_PHRASE);  // 낱말 중간에서 줄을 안 바꾼다
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    TextView title(CharSequence s, float sp, int color) {
        TextView t = text(s, sp, color, false);
        t.setTypeface(display);
        t.setLineSpacing(0, 1f);
        t.setLetterSpacing(0.02f);
        return t;
    }

    /** 화면마다 하나뿐인 주된 버튼. 봉투 위에 놓는다. */
    Button primary(String label) {
        return button(label, 0xFFFFFFFF, rounded(NAVY, 0, 14), 52, 17);
    }

    /** 곁들이는 버튼. color 는 놓이는 바탕에서 읽히는 색. */
    Button secondary(String label, int color, int stroke) {
        return button(label, color, rounded(Color.TRANSPARENT, stroke, 14), 48, 15);
    }

    /** 테두리 없는 글자 버튼. */
    Button plain(String label, int color) {
        return button(label, color, rounded(Color.TRANSPARENT, 0, 10), 48, 15);
    }

    private Button button(String label, int color, Drawable shape, int heightDp, float sp) {
        Button b = new Button(c);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(color);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(color & 0x00FFFFFF | 0x33000000),
                shape, rounded(0xFFFFFFFF, 0, 14)));
        b.setMinHeight(dp(heightDp));
        b.setMinimumHeight(dp(heightDp));
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(16), 0, dp(16), 0);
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
