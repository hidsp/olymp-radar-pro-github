package ru.olympradar.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** Фон приложения: ровное поле с двумя еле заметными цветными пятнами под тему. */
final class Backdrop extends View {

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);

    Backdrop(Context context) {
        super(context);
        setLayerType(View.LAYER_TYPE_SOFTWARE, null);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        paint.setShader(null);
        paint.setColor(Palette.BG);
        canvas.drawRect(0, 0, w, h, paint);

        int glowBlue = Palette.withAlpha(Palette.PRIMARY, Palette.isDark() ? 0.16f : 0.08f);
        int glowMint = Palette.withAlpha(Palette.MINT, Palette.isDark() ? 0.10f : 0.07f);
        int clear = Palette.withAlpha(Palette.BG, 0f);

        paint.setShader(new RadialGradient(w * 0.92f, h * 0.04f, h * 0.42f,
                new int[]{glowBlue, clear}, new float[]{0f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);

        paint.setShader(new RadialGradient(w * 0.02f, h * 0.72f, h * 0.4f,
                new int[]{glowMint, clear}, new float[]{0f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);

        paint.setShader(new LinearGradient(0, h * 0.55f, 0, h,
                new int[]{clear, Palette.withAlpha(Palette.isDark() ? 0xFF05080F : 0xFFE7EDF9, 0.5f)},
                new float[]{0f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);
    }
}
