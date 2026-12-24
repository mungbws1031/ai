package app.feedsaver;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import java.util.List;

/** 봉투 위로 고개를 내민 사진 석 장. 저장한 사진이 있으면 그 사진을, 없으면 그림을 보여 준다. */
final class Prints extends FrameLayout {
    // 뒤 → 앞 순서. 맨 앞 가운데가 가장 최근 사진.
    private static final float[] TILT = {-9, 8, -2};
    private static final float[] SHIFT = {-0.78f, 0.78f, 0};
    private static final float[] DROP = {0.16f, 0.12f, 0};

    private final int w, h;
    private final Print[] prints = new Print[3];

    Prints(Context c, Ui ui, float widthDp) {
        super(c);
        w = ui.dp(widthDp);
        h = Math.round(w * 1.32f);
        setClipChildren(false);
        for (int i = 0; i < 3; i++) {
            prints[i] = new Print(c, ui, i);
            LayoutParams p = new LayoutParams(w, h);
            p.gravity = android.view.Gravity.CENTER_HORIZONTAL;
            p.topMargin = ui.dp(10);
            prints[i].setRotation(TILT[i]);
            prints[i].setTranslationX(SHIFT[i] * w);
            prints[i].setTranslationY(DROP[i] * h);
            addView(prints[i], p);
        }
    }

    /** 최근 것부터. 비어 있으면 그림으로 되돌린다. */
    void show(List<Album.Item> items) {
        for (int i = 0; i < 3; i++) {
            int order = 2 - i;   // 맨 앞(2)이 첫 번째
            Album.Item item = order < items.size() ? items.get(order) : null;
            prints[i].set(item);
            // 저장한 사진이 한두 장이면 그림을 섞지 않고 있는 것만 보여 준다.
            prints[i].setVisibility(item == null && !items.isEmpty() ? INVISIBLE : VISIBLE);
            prints[i].setTranslationX(items.size() == 2 && i != 0 ? (i == 2 ? -0.18f : 0.62f) * w : SHIFT[i] * w);
        }
    }

    /** 0 = 다 나와 있음, 1 = 봉투 속으로 들어감. */
    void sink(float amount, boolean animate) {
        for (int i = 0; i < 3; i++) {
            float y = (DROP[i] + amount) * h;
            if (animate) {
                prints[i].animate().translationY(y).setDuration(280).setInterpolator(new DecelerateInterpolator());
            } else {
                prints[i].setTranslationY(y);
            }
        }
    }

    /** 저장한 사진이 봉투에서 쏙 올라온다. */
    void popUp() {
        for (int i = 0; i < 3; i++) {
            prints[i].animate().cancel();
            prints[i].setTranslationY(h);
            prints[i].animate().translationY(DROP[i] * h).setStartDelay((2 - i) * 60L).setDuration(420)
                    .setInterpolator(new OvershootInterpolator(1.1f));
        }
    }

    /** 흰 테두리가 있는 인화 사진 한 장. */
    private static final class Print extends View {
        private static final int[] SKY = {0xFFF7B7A3, 0xFFA9DCC3, 0xFFAFCBF5};
        private static final int[] HILL = {0xFFE07F6A, 0xFF4FA583, 0xFF5B84D6};

        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        private final float edge, r;
        private final int kind;
        private final int shadow;
        private Album.Item item;

        Print(Context c, Ui ui, int kind) {
            super(c);
            this.kind = kind;
            edge = ui.dp(5);
            r = ui.dp(4);
            shadow = ui.dp(5);
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        }

        void set(Album.Item next) {
            item = next;
            boolean open = next != null;
            setOnClickListener(open ? v -> Album.open(getContext(), next) : null);
            setClickable(open);
            setImportantForAccessibility(open ? IMPORTANT_FOR_ACCESSIBILITY_YES : IMPORTANT_FOR_ACCESSIBILITY_NO);
            setContentDescription(open ? (next.video() ? "저장한 영상 열기" : "저장한 사진 열기") : null);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight();
            paint.setColor(0xFFFFFFFF);
            paint.setShadowLayer(shadow, 0, shadow / 3f, 0x401B2440);
            c.drawRoundRect(0, 0, w, h, r, r, paint);
            paint.clearShadowLayer();

            RectF in = new RectF(edge, edge, w - edge, h - edge);
            Bitmap b = item == null ? null : item.thumb();
            if (b == null) {
                picture(c, in);
            } else {
                float scale = Math.max(in.width() / b.getWidth(), in.height() / b.getHeight());
                int sw = Math.round(in.width() / scale), sh = Math.round(in.height() / scale);
                int x = (b.getWidth() - sw) / 2, y = (b.getHeight() - sh) / 2;
                c.drawBitmap(b, new Rect(x, y, x + sw, y + sh), in, paint);
            }
            if (item != null && item.video()) play(c, in);
        }

        /** 아직 저장한 사진이 없을 때의 풍경 그림. */
        private void picture(Canvas c, RectF in) {
            c.save();
            c.clipRect(in);
            paint.setColor(SKY[kind]);
            c.drawRect(in, paint);
            paint.setColor(0xFFFFF3C9);
            c.drawCircle(in.left + in.width() * 0.7f, in.top + in.height() * 0.26f, in.width() * 0.13f, paint);
            paint.setColor(HILL[kind]);
            c.drawCircle(in.left + in.width() * 0.22f, in.top + in.height() * 1.02f, in.width() * 0.62f, paint);
            c.drawCircle(in.left + in.width() * 0.95f, in.top + in.height() * 1.12f, in.width() * 0.6f, paint);
            c.restore();
        }

        private void play(Canvas c, RectF in) {
            float s = in.width() * 0.13f, x = in.centerX(), y = in.top + in.height() * 0.36f;
            paint.setColor(0xB31B2440);
            c.drawCircle(x, y, s * 1.7f, paint);
            Path p = new Path();
            p.moveTo(x - s * 0.55f, y - s * 0.8f);
            p.lineTo(x + s * 0.9f, y);
            p.lineTo(x - s * 0.55f, y + s * 0.8f);
            p.close();
            paint.setColor(0xFFFFFFFF);
            c.drawPath(p, paint);
        }
    }
}
