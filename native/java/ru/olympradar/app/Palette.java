package ru.olympradar.app;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;

/** Единственный источник цвета, радиуса и шрифта в приложении: две темы, светлая и тёмная. */
final class Palette {

    static int BG = 0xFFF3F6FC;
    static int SURFACE = 0xFFFFFFFF;
    static int SURFACE_SOFT = 0xFFF7F9FE;
    static int SURFACE_PRESS = 0xFFEAF0FB;
    static int STROKE = 0xFFE4EAF6;
    static int STROKE_STRONG = 0xFFD3DCEE;

    static int PRIMARY = 0xFF2F5BFF;
    static int PRIMARY_DEEP = 0xFF1D3FD1;
    static int PRIMARY_SOFT = 0xFFE9EFFF;

    static int MINT = 0xFF10B981;
    static int MINT_SOFT = 0xFFE3F7EF;
    static int AMBER = 0xFFE08A0B;
    static int AMBER_SOFT = 0xFFFDF3E1;
    static int ROSE = 0xFFE8456B;
    static int ROSE_SOFT = 0xFFFDE9EE;

    static int TEXT = 0xFF13203A;
    static int TEXT_SOFT = 0xFF3B4A66;
    static int MUTED = 0xFF6B7896;
    static int FAINT = 0xFF9AA6BE;

    static final int WHITE = 0xFFFFFFFF;

    private static boolean dark;

    private Palette() {
    }

    static boolean isDark() {
        return dark;
    }

    /** Выставляет палитру целиком: вызывается до сборки экранов. */
    static void apply(boolean darkTheme) {
        dark = darkTheme;
        if (darkTheme) {
            BG = 0xFF0B1120;
            SURFACE = 0xFF141C2E;
            SURFACE_SOFT = 0xFF1A2338;
            SURFACE_PRESS = 0xFF222C44;
            STROKE = 0xFF25314A;
            STROKE_STRONG = 0xFF33415F;

            PRIMARY = 0xFF6D89FF;
            PRIMARY_DEEP = 0xFF3D57E8;
            PRIMARY_SOFT = 0xFF1B2543;

            MINT = 0xFF3DD9A0;
            MINT_SOFT = 0xFF112C25;
            AMBER = 0xFFF2B44C;
            AMBER_SOFT = 0xFF32260F;
            ROSE = 0xFFFB7E9B;
            ROSE_SOFT = 0xFF331E28;

            TEXT = 0xFFEFF3FC;
            TEXT_SOFT = 0xFFC9D2E6;
            MUTED = 0xFF93A1BC;
            FAINT = 0xFF8B97B1;
        } else {
            BG = 0xFFF3F6FC;
            SURFACE = 0xFFFFFFFF;
            SURFACE_SOFT = 0xFFF7F9FE;
            SURFACE_PRESS = 0xFFEAF0FB;
            STROKE = 0xFFE4EAF6;
            STROKE_STRONG = 0xFFD3DCEE;

            PRIMARY = 0xFF2F5BFF;
            PRIMARY_DEEP = 0xFF1D3FD1;
            PRIMARY_SOFT = 0xFFE9EFFF;

            MINT = 0xFF10B981;
            MINT_SOFT = 0xFFE3F7EF;
            AMBER = 0xFFE08A0B;
            AMBER_SOFT = 0xFFFDF3E1;
            ROSE = 0xFFE8456B;
            ROSE_SOFT = 0xFFFDE9EE;

            TEXT = 0xFF13203A;
            TEXT_SOFT = 0xFF3B4A66;
            MUTED = 0xFF6B7896;
            FAINT = 0xFF9AA6BE;
        }
    }

    static int dp(Context c, float value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, c.getResources().getDisplayMetrics()));
    }

    static float dpf(Context c, float value) {
        return TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, c.getResources().getDisplayMetrics());
    }

    static Typeface display(Context c) {
        return Typeface.create("sans-serif", Typeface.BOLD);
    }

    static Typeface medium(Context c) {
        return Typeface.create("sans-serif-medium", Typeface.NORMAL);
    }

    static Typeface body(Context c) {
        return Typeface.create("sans-serif", Typeface.NORMAL);
    }

    static GradientDrawable round(Context c, int color, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setColor(color);
        d.setCornerRadius(dpf(c, radiusDp));
        return d;
    }

    static GradientDrawable roundStroke(Context c, int color, int stroke, float radiusDp) {
        GradientDrawable d = round(c, color, radiusDp);
        d.setStroke(Math.max(1, dp(c, 1f)), stroke);
        return d;
    }

    static GradientDrawable gradient(Context c, int from, int to, float radiusDp, boolean horizontal) {
        GradientDrawable d = new GradientDrawable(
                horizontal ? GradientDrawable.Orientation.LEFT_RIGHT
                        : GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{from, to});
        d.setCornerRadius(dpf(c, radiusDp));
        return d;
    }

    static GradientDrawable primaryFill(Context c, float radiusDp) {
        return dark
                ? gradient(c, 0xFF4B66FF, 0xFF3A54E0, radiusDp, true)
                : gradient(c, PRIMARY, PRIMARY_DEEP, radiusDp, true);
    }

    static int withAlpha(int color, float alpha) {
        int a = Math.round(255 * Math.max(0f, Math.min(1f, alpha)));
        return (color & 0x00FFFFFF) | (a << 24);
    }

    /** Мягкая подложка под цвет предмета: 12% от основного тона. */
    static int tint(int color) {
        return withAlpha(color, dark ? 0.22f : 0.12f);
    }
}
