package app.feedsaver;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;

/** 사진 봉투 앞면: 위쪽 가운데에 사진을 집어 꺼내는 반달 홈이 있다. 홈으로 뒤의 사진이 비친다. */
final class Pocket extends Drawable {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final float notch, top, bottom;

    /** notch: 홈의 반지름, top·bottom: 위·아래 모서리 둥글기 (px). */
    Pocket(int color, float notch, float top, float bottom) {
        paint.setColor(color);
        this.notch = notch;
        this.top = top;
        this.bottom = bottom;
    }

    @Override
    public void draw(Canvas canvas) {
        RectF b = new RectF(getBounds());
        float x = b.centerX(), lip = notch * 0.28f;
        path.rewind();
        path.moveTo(b.left, b.top + top);
        path.quadTo(b.left, b.top, b.left + top, b.top);
        path.lineTo(x - notch - lip, b.top);
        path.quadTo(x - notch, b.top, x - notch * 0.96f, b.top + lip);
        path.arcTo(x - notch, b.top - notch, x + notch, b.top + notch, 164, -148, false);
        path.quadTo(x + notch, b.top, x + notch + lip, b.top);
        path.lineTo(b.right - top, b.top);
        path.quadTo(b.right, b.top, b.right, b.top + top);
        path.lineTo(b.right, b.bottom - bottom);
        path.quadTo(b.right, b.bottom, b.right - bottom, b.bottom);
        path.lineTo(b.left + bottom, b.bottom);
        path.quadTo(b.left, b.bottom, b.left, b.bottom - bottom);
        path.close();
        canvas.drawPath(path, paint);
    }

    @Override public void setAlpha(int alpha) { paint.setAlpha(alpha); }
    @Override public void setColorFilter(ColorFilter f) { paint.setColorFilter(f); }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
}
