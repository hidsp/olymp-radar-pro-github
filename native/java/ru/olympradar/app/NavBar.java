package ru.olympradar.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Нижняя панель: белая капсула с тремя разделами и скользящей подсветкой. */
final class NavBar extends FrameLayout {

    interface Listener {
        void onTab(int index);
    }

    private static final String[] LABELS = {"Главная", "Каталог", "План"};
    private static final int[] ICONS = {Glyph.HOME, Glyph.BOOK, Glyph.CALENDAR};

    private final LinearLayout tabsRow;
    private final View indicator;
    private final Glyph[] glyphs = new Glyph[3];
    private final TextView[] labels = new TextView[3];
    private Listener listener;
    private int current;

    NavBar(Context c) {
        super(c);

        View background = new View(c);
        GradientDrawable shape = Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE, 26f);
        background.setBackground(shape);
        background.setElevation(Palette.dpf(c, 8f));
        addView(background, new LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        indicator = new View(c);
        indicator.setBackground(Palette.round(c, Palette.PRIMARY_SOFT, 19f));
        indicator.setElevation(Palette.dpf(c, 9f));
        addView(indicator, new LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT));

        tabsRow = new LinearLayout(c);
        tabsRow.setOrientation(LinearLayout.HORIZONTAL);
        tabsRow.setElevation(Palette.dpf(c, 10f));
        int pad = Palette.dp(c, 6f);
        tabsRow.setPadding(pad, pad, pad, pad);
        addView(tabsRow, new LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        for (int i = 0; i < 3; i++) {
            LinearLayout tab = new LinearLayout(c);
            tab.setOrientation(LinearLayout.VERTICAL);
            tab.setGravity(Gravity.CENTER);
            tab.setBackgroundColor(0x00000000);

            Glyph glyph = new Glyph(c, ICONS[i], Palette.MUTED);
            glyphs[i] = glyph;
            tab.addView(glyph, new LinearLayout.LayoutParams(Palette.dp(c, 21f), Palette.dp(c, 21f)));

            TextView label = Ui.text(c, LABELS[i], 10.5f, Palette.MUTED, Palette.medium(c));
            label.setPadding(0, Palette.dp(c, 4f), 0, 0);
            labels[i] = label;
            tab.addView(label);

            final int index = i;
            tab.setOnClickListener(new OnClickListener() {
                @Override
                public void onClick(View v) {
                    v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                    if (listener != null) listener.onTab(index);
                }
            });
            tabsRow.addView(tab, new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        }
        paint(false);
    }

    void setListener(Listener value) {
        listener = value;
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        placeIndicator(false);
    }

    void setCurrent(int index, boolean animate) {
        boolean changed = current != index;
        current = index;
        paint(changed && animate);
        placeIndicator(animate && changed);
    }

    private void paint(boolean animate) {
        for (int i = 0; i < 3; i++) {
            int color = i == current ? Palette.PRIMARY : Palette.MUTED;
            glyphs[i].setColor(color);
            labels[i].setTextColor(color);
        }
    }

    private void placeIndicator(boolean animate) {
        if (tabsRow.getChildCount() < 3) return;
        View tab = tabsRow.getChildAt(current);
        int left = tabsRow.getPaddingLeft();
        int step = tabsRow.getWidth() - tabsRow.getPaddingLeft() - tabsRow.getPaddingRight();
        if (step <= 0) return;
        float tabWidth = step / 3f;
        float target = left + tabWidth * current;

        LayoutParams params = (LayoutParams) indicator.getLayoutParams();
        if (animate) {
            final float fromX = indicator.getX();
            final float toX = target;
            final int fromW = params.width;
            final int toW = Math.round(tabWidth);
            ValueAnimator animator = ValueAnimator.ofFloat(0f, 1f);
            animator.setDuration(260);
            animator.setInterpolator(new DecelerateInterpolator(1.4f));
            animator.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
                @Override
                public void onAnimationUpdate(ValueAnimator a) {
                    float t = a.getAnimatedFraction();
                    indicator.setX(fromX + (toX - fromX) * t);
                    LayoutParams p = (LayoutParams) indicator.getLayoutParams();
                    p.width = Math.round(fromW + (toW - fromW) * t);
                    indicator.setLayoutParams(p);
                }
            });
            animator.start();
        } else {
            params.width = Math.round(tabWidth);
            indicator.setX(target);
            indicator.setLayoutParams(params);
        }
    }
}
