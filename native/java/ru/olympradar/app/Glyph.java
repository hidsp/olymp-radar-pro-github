package ru.olympradar.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;

/** Мелкие знаки, нарисованные вручную: не зависим от того, есть ли глиф в шрифте телефона. */
final class Glyph extends View {

    static final int SEARCH = 0;
    static final int CHECK = 1;
    static final int HOME = 2;
    static final int BOOK = 3;
    static final int CALENDAR = 4;
    static final int STAR = 5;
    static final int CLOCK = 6;
    static final int ARROW = 7;
    static final int PLUS = 8;
    static final int MINUS = 9;
    static final int MOON = 10;
    static final int SUN = 11;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF rect = new RectF();
    private final int kind;
    private int color;
    private boolean filled;

    Glyph(Context context, int kind, int color) {
        super(context);
        this.kind = kind;
        this.color = color;
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
    }

    void setColor(int value) {
        color = value;
        invalidate();
    }

    void setFilled(boolean value) {
        filled = value;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float w = getWidth();
        float h = getHeight();
        if (w <= 0 || h <= 0) return;
        float stroke = Math.max(1.5f, Palette.dpf(getContext(), 1.9f));
        paint.setColor(color);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(stroke);
        path.reset();

        if (kind == SEARCH) {
            float r = Math.min(w, h) * 0.28f;
            float cx = w * 0.43f;
            float cy = h * 0.43f;
            canvas.drawCircle(cx, cy, r, paint);
            canvas.drawLine(cx + r * 0.7f, cy + r * 0.7f, w * 0.84f, h * 0.84f, paint);
            return;
        }

        if (kind == HOME) {
            path.moveTo(w * 0.15f, h * 0.48f);
            path.lineTo(w * 0.5f, h * 0.18f);
            path.lineTo(w * 0.85f, h * 0.48f);
            canvas.drawPath(path, paint);
            path.reset();
            path.moveTo(w * 0.24f, h * 0.44f);
            path.lineTo(w * 0.24f, h * 0.82f);
            path.lineTo(w * 0.76f, h * 0.82f);
            path.lineTo(w * 0.76f, h * 0.44f);
            canvas.drawPath(path, paint);
            return;
        }

        if (kind == BOOK) {
            path.moveTo(w * 0.5f, h * 0.32f);
            path.cubicTo(w * 0.36f, h * 0.22f, w * 0.22f, h * 0.22f, w * 0.14f, h * 0.26f);
            path.lineTo(w * 0.14f, h * 0.78f);
            path.cubicTo(w * 0.24f, h * 0.74f, w * 0.38f, h * 0.75f, w * 0.5f, h * 0.84f);
            path.cubicTo(w * 0.62f, h * 0.75f, w * 0.76f, h * 0.74f, w * 0.86f, h * 0.78f);
            path.lineTo(w * 0.86f, h * 0.26f);
            path.cubicTo(w * 0.78f, h * 0.22f, w * 0.64f, h * 0.22f, w * 0.5f, h * 0.32f);
            path.close();
            canvas.drawPath(path, paint);
            canvas.drawLine(w * 0.5f, h * 0.32f, w * 0.5f, h * 0.84f, paint);
            return;
        }

        if (kind == CALENDAR) {
            rect.set(w * 0.16f, h * 0.26f, w * 0.84f, h * 0.84f);
            canvas.drawRoundRect(rect, w * 0.14f, h * 0.14f, paint);
            canvas.drawLine(w * 0.16f, h * 0.42f, w * 0.84f, h * 0.42f, paint);
            canvas.drawLine(w * 0.36f, h * 0.16f, w * 0.36f, h * 0.3f, paint);
            canvas.drawLine(w * 0.64f, h * 0.16f, w * 0.64f, h * 0.3f, paint);
            paint.setStyle(Paint.Style.FILL);
            canvas.drawCircle(w * 0.5f, h * 0.64f, w * 0.075f, paint);
            return;
        }

        if (kind == STAR) {
            path.moveTo(w * 0.5f, h * 0.14f);
            path.lineTo(w * 0.62f, h * 0.4f);
            path.lineTo(w * 0.9f, h * 0.44f);
            path.lineTo(w * 0.69f, h * 0.63f);
            path.lineTo(w * 0.75f, h * 0.9f);
            path.lineTo(w * 0.5f, h * 0.76f);
            path.lineTo(w * 0.25f, h * 0.9f);
            path.lineTo(w * 0.31f, h * 0.63f);
            path.lineTo(w * 0.1f, h * 0.44f);
            path.lineTo(w * 0.38f, h * 0.4f);
            path.close();
            paint.setStyle(filled ? Paint.Style.FILL : Paint.Style.STROKE);
            canvas.drawPath(path, paint);
            return;
        }

        if (kind == CLOCK) {
            canvas.drawCircle(w * 0.5f, h * 0.5f, Math.min(w, h) * 0.34f, paint);
            canvas.drawLine(w * 0.5f, h * 0.32f, w * 0.5f, h * 0.52f, paint);
            canvas.drawLine(w * 0.5f, h * 0.52f, w * 0.63f, h * 0.6f, paint);
            return;
        }

        if (kind == ARROW) {
            canvas.drawLine(w * 0.2f, h * 0.5f, w * 0.8f, h * 0.5f, paint);
            path.moveTo(w * 0.62f, h * 0.3f);
            path.lineTo(w * 0.82f, h * 0.5f);
            path.lineTo(w * 0.62f, h * 0.7f);
            canvas.drawPath(path, paint);
            return;
        }

        if (kind == PLUS) {
            canvas.drawLine(w * 0.22f, h * 0.5f, w * 0.78f, h * 0.5f, paint);
            canvas.drawLine(w * 0.5f, h * 0.22f, w * 0.5f, h * 0.78f, paint);
            return;
        }

        if (kind == MINUS) {
            canvas.drawLine(w * 0.22f, h * 0.5f, w * 0.78f, h * 0.5f, paint);
            return;
        }

        if (kind == MOON) {
            rect.set(w * 0.18f, h * 0.16f, w * 0.82f, h * 0.84f);
            path.addArc(rect, 70f, 220f);
            path.moveTo(w * 0.66f, h * 0.2f);
            path.cubicTo(w * 0.5f, h * 0.34f, w * 0.5f, h * 0.66f, w * 0.66f, h * 0.8f);
            canvas.drawPath(path, paint);
            return;
        }

        if (kind == SUN) {
            canvas.drawCircle(w * 0.5f, h * 0.5f, Math.min(w, h) * 0.19f, paint);
            for (int i = 0; i < 8; i++) {
                double angle = Math.PI * i / 4.0;
                float inner = Math.min(w, h) * 0.29f;
                float outer = Math.min(w, h) * 0.42f;
                canvas.drawLine(
                        (float) (w * 0.5 + Math.cos(angle) * inner),
                        (float) (h * 0.5 + Math.sin(angle) * inner),
                        (float) (w * 0.5 + Math.cos(angle) * outer),
                        (float) (h * 0.5 + Math.sin(angle) * outer), paint);
            }
            return;
        }

        path.moveTo(w * 0.16f, h * 0.54f);
        path.lineTo(w * 0.42f, h * 0.78f);
        path.lineTo(w * 0.86f, h * 0.24f);
        canvas.drawPath(path, paint);
    }
}
