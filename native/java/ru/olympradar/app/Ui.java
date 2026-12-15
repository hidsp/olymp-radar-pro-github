package ru.olympradar.app;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;

/** Фабрики мелких деталей интерфейса: один и тот же текст, карточка и пилюля везде. */
final class Ui {

    private Ui() {
    }

    static TextView text(Context c, String value, float sp, int color, Typeface typeface) {
        TextView view = new TextView(c);
        view.setText(value);
        view.setTextColor(color);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        view.setTypeface(typeface);
        view.setIncludeFontPadding(false);
        return view;
    }

    static TextView label(Context c, String value) {
        return text(c, value, 12f, Palette.MUTED, Palette.medium(c));
    }

    static TextView sectionTitle(Context c, String value) {
        return text(c, value, 18f, Palette.TEXT, Palette.display(c));
    }

    static TextView heading(Context c, String value) {
        return text(c, value, 27f, Palette.TEXT, Palette.display(c));
    }

    static LinearLayout column(Context c) {
        LinearLayout layout = new LinearLayout(c);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    static LinearLayout row(Context c, int gravity) {
        LinearLayout layout = new LinearLayout(c);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setGravity(gravity);
        return layout;
    }

    /** Белая карточка с тонкой рамкой и мягкой тенью — основа всего экрана. */
    static LinearLayout card(Context c) {
        LinearLayout layout = column(c);
        layout.setPadding(Palette.dp(c, 18f), Palette.dp(c, 17f), Palette.dp(c, 18f), Palette.dp(c, 17f));
        layout.setBackground(Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE, 22f));
        layout.setElevation(Palette.dpf(c, 1.5f));
        return layout;
    }

    static void space(View view, int heightDp, Context c) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(1, Palette.dp(c, heightDp));
        view.setLayoutParams(params);
    }

    static View spacer(Context c, int heightDp) {
        View view = new View(c);
        view.setLayoutParams(new LinearLayout.LayoutParams(1, Palette.dp(c, heightDp)));
        return view;
    }

    static Drawable pressable(Context c, float radiusDp, int normal, int pressed) {
        StateListDrawable states = new StateListDrawable();
        GradientDrawable pressedDrawable = Palette.roundStroke(c, pressed, Palette.STROKE, radiusDp);
        GradientDrawable normalDrawable = Palette.roundStroke(c, normal, Palette.STROKE, radiusDp);
        states.addState(new int[]{android.R.attr.state_pressed}, pressedDrawable);
        states.addState(new int[]{}, normalDrawable);
        return states;
    }

    /** Пилюля-фильтр: цветная точка предмета внутри, выбранная заливается синим. */
    static TextView chip(Context c, String value, int tint, boolean active) {
        TextView view = text(c, value, 12.5f, active ? Palette.WHITE : Palette.TEXT_SOFT,
                Palette.medium(c));
        view.setPadding(Palette.dp(c, 13f), Palette.dp(c, 9f), Palette.dp(c, 14f), Palette.dp(c, 9f));
        if (active) {
            view.setBackground(Palette.round(c, Palette.PRIMARY, 999f));
        } else {
            view.setBackground(Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE, 999f));
            GradientDrawable dot = Palette.round(c, tint, 99f);
            int size = Palette.dp(c, 7f);
            dot.setSize(size, size);
            dot.setBounds(0, 0, size, size);
            view.setCompoundDrawables(dot, null, null, null);
            view.setCompoundDrawablePadding(Palette.dp(c, 7f));
        }
        return view;
    }

    static View bar(Context c, int color, int widthDp, int heightDp) {
        View view = new View(c);
        view.setBackground(Palette.round(c, color, 3f));
        view.setLayoutParams(new LinearLayout.LayoutParams(Palette.dp(c, widthDp), Palette.dp(c, heightDp)));
        return view;
    }

    static View dot(Context c, int color, int sizeDp) {
        View view = new View(c);
        view.setBackground(Palette.round(c, color, 99f));
        view.setLayoutParams(new LinearLayout.LayoutParams(Palette.dp(c, sizeDp), Palette.dp(c, sizeDp)));
        return view;
    }

    /** Кружок с первой буквой предмета: спокойная подложка и цветной знак. */
    static TextView iconBadge(Context c, Model model, float sizeDp, float letterSp) {
        int color = Subjects.color(model.subject);
        String letter = Subjects.label(model.subject).substring(0, 1).toUpperCase();
        TextView badge = text(c, letter, letterSp, color, Palette.display(c));
        badge.setGravity(Gravity.CENTER);
        badge.setBackground(Palette.round(c, Palette.tint(color), sizeDp / 2f));
        badge.setLayoutParams(new LinearLayout.LayoutParams(Palette.dp(c, sizeDp), Palette.dp(c, sizeDp)));
        return badge;
    }

    /** Строка материала для списков: знак предмета, название, метаданные, звезда. */
    static View materialRow(final MainActivity activity, final Model model, final boolean saved,
                            final View.OnClickListener open, final View.OnClickListener star) {
        final Context c = activity;
        LinearLayout row = row(c, Gravity.CENTER_VERTICAL);
        row.setPadding(Palette.dp(c, 14f), Palette.dp(c, 13f), Palette.dp(c, 10f), Palette.dp(c, 13f));
        row.setBackground(pressable(c, 20f, Palette.SURFACE, Palette.SURFACE_PRESS));
        row.setElevation(Palette.dpf(c, 1f));
        row.setOnClickListener(open);

        TextView icon = iconBadge(c, model, 40f, 16f);
        icon.setTag("icon");
        row.addView(icon);

        LinearLayout texts = column(c);
        LinearLayout.LayoutParams textParams = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        textParams.leftMargin = Palette.dp(c, 12f);
        textParams.rightMargin = Palette.dp(c, 8f);
        texts.setLayoutParams(textParams);

        TextView title = text(c, model.title, 15f, Palette.TEXT, Palette.medium(c));
        title.setMaxLines(2);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setTag("title");
        texts.addView(title);

        TextView meta = text(c, metaLine(model), 12f, Palette.MUTED, Palette.body(c));
        meta.setMaxLines(1);
        meta.setEllipsize(android.text.TextUtils.TruncateAt.END);
        meta.setPadding(0, Palette.dp(c, 4f), 0, 0);
        meta.setTag("meta");
        texts.addView(meta);

        row.addView(texts);

        TextView badge = text(c, saved ? "★" : "☆", 19f,
                saved ? Palette.AMBER : Palette.FAINT, Palette.body(c));
        badge.setPadding(Palette.dp(c, 8f), Palette.dp(c, 8f), Palette.dp(c, 4f), Palette.dp(c, 8f));
        badge.setOnClickListener(star);
        badge.setTag("badge");
        row.addView(badge);

        return row;
    }

    static String metaLine(Model model) {
        StringBuilder sb = new StringBuilder();
        if (!model.org.isEmpty()) sb.append(model.org);
        if (!model.formats.isEmpty()) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(Subjects.format(model.formats.get(0)));
        }
        if (!model.level.isEmpty()) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(Subjects.level(model.level));
        }
        return sb.toString();
    }

    static String joinTags(List<String> tags) {
        StringBuilder sb = new StringBuilder();
        for (String tag : tags) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(tag);
        }
        return sb.toString();
    }

    static void appear(View view, long delay) {
        view.setAlpha(0f);
        view.setTranslationY(Palette.dpf(view.getContext(), 12f));
        view.animate().alpha(1f).translationY(0f).setStartDelay(delay).setDuration(320).start();
    }

    static LinearLayout.LayoutParams full() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    static LinearLayout.LayoutParams fullWeight() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
    }

    static View progressBar(Context c, float fraction, int color) {
        LinearLayout holder = new LinearLayout(c);
        holder.setOrientation(LinearLayout.HORIZONTAL);
        holder.setBackground(Palette.round(c, Palette.SURFACE_PRESS, 99f));
        int height = Palette.dp(c, 7f);
        holder.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, height));

        View fill = new View(c);
        fill.setBackground(Palette.round(c, color, 99f));
        int width = Math.round(Math.max(0f, Math.min(1f, fraction)) * 1000f);
        fill.setLayoutParams(new LinearLayout.LayoutParams(0, height, Math.max(1, width)));
        holder.addView(fill);

        View rest = new View(c);
        rest.setLayoutParams(new LinearLayout.LayoutParams(0, height, Math.max(0, 1000 - width)));
        holder.addView(rest);
        return holder;
    }

    /** Маленькая цветная пилюля со сроком: чем ближе дедлайн, тем теплее цвет. */
    static TextView deadlinePill(Context c, String value, int days) {
        int color;
        int soft;
        if (days <= 3) {
            color = Palette.ROSE;
            soft = Palette.ROSE_SOFT;
        } else if (days <= 14) {
            color = Palette.AMBER;
            soft = Palette.AMBER_SOFT;
        } else {
            color = Palette.PRIMARY;
            soft = Palette.PRIMARY_SOFT;
        }
        TextView pill = text(c, value, 11.5f, color, Palette.medium(c));
        pill.setPadding(Palette.dp(c, 9f), Palette.dp(c, 5f), Palette.dp(c, 9f), Palette.dp(c, 5f));
        pill.setBackground(Palette.round(c, soft, 99f));
        return pill;
    }

    static TextView primaryButton(Context c, String value) {
        TextView button = text(c, value, 15f, Palette.WHITE, Palette.medium(c));
        button.setGravity(Gravity.CENTER);
        button.setPadding(0, Palette.dp(c, 15f), 0, Palette.dp(c, 15f));
        button.setBackground(Palette.primaryFill(c, 18f));
        button.setElevation(Palette.dpf(c, 3f));
        return button;
    }

    /** Кнопка выбора темы: показывает, куда переключимся. */
    static View themeButton(final MainActivity activity) {
        Context c = activity;
        LinearLayout holder = row(c, Gravity.CENTER);
        holder.setBackground(pressable(c, 99f, Palette.SURFACE, Palette.SURFACE_PRESS));
        holder.setPadding(Palette.dp(c, 10f), Palette.dp(c, 8f), Palette.dp(c, 12f), Palette.dp(c, 8f));

        Glyph icon = new Glyph(c, Palette.isDark() ? Glyph.SUN : Glyph.MOON, Palette.TEXT_SOFT);
        holder.addView(icon, new LinearLayout.LayoutParams(Palette.dp(c, 16f), Palette.dp(c, 16f)));

        TextView label = text(c, Palette.isDark() ? "Светлая" : "Тёмная", 12f,
                Palette.TEXT_SOFT, Palette.medium(c));
        label.setPadding(Palette.dp(c, 6f), 0, 0, 0);
        holder.addView(label);

        holder.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                activity.toggleTheme();
            }
        });
        return holder;
    }
}
