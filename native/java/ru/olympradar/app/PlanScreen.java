package ru.olympradar.app;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.Set;

/** Экран «План»: предмет, уровень, число недель и готовые недели с отметками. */
final class PlanScreen {

    private final MainActivity activity;
    private final ScrollView root;
    private Plan plan;
    private String subject;
    private String level = "basic";
    private int weeks = 6;

    PlanScreen(MainActivity activity) {
        this.activity = activity;
        this.subject = activity.store.subject();
        this.plan = Store.decode(activity.store.planJson());
        if (plan != null) {
            subject = plan.subject;
            level = plan.level;
            weeks = plan.weeks;
        }
        root = new ScrollView(activity);
        root.setVerticalScrollBarEnabled(false);
        root.setClipToPadding(false);
        root.setPadding(0, 0, 0, Palette.dp(activity, 104f));
        rebuild();
    }

    View view() {
        return root;
    }

    private void rebuild() {
        Context c = activity;
        root.removeAllViews();
        LinearLayout content = Ui.column(c);
        content.setPadding(Palette.dp(c, 18f), Palette.dp(c, 10f), Palette.dp(c, 18f), 0);
        root.addView(content);

        LinearLayout header = Ui.row(c, Gravity.CENTER_VERTICAL);
        header.addView(Ui.heading(c, "План подготовки"),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(Ui.themeButton(activity));
        content.addView(header, Ui.full());

        TextView subtitle = Ui.text(c,
                "Предмет, уровень и срок — маршрут соберётся из базы сайта",
                12.5f, Palette.MUTED, Palette.body(c));
        subtitle.setPadding(0, Palette.dp(c, 6f), 0, 0);
        content.addView(subtitle);

        content.addView(Ui.spacer(c, 18));
        content.addView(formCard(), Ui.full());

        content.addView(Ui.spacer(c, 14));

        TextView button = Ui.primaryButton(c,
                plan == null ? "Собрать план" : "Пересобрать план");
        button.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                plan = Plan.build(activity.catalog, subject, level, weeks);
                activity.store.setSubject(subject);
                activity.store.savePlan(Store.encode(plan));
                rebuild();
            }
        });
        content.addView(button, Ui.full());

        content.addView(Ui.spacer(c, 20));

        if (plan == null) {
            content.addView(emptyState(c));
            return;
        }

        content.addView(progressCard(), Ui.full());
        content.addView(Ui.spacer(c, 16));

        for (Plan.Task task : plan.tasks) {
            content.addView(weekCard(task), Ui.full());
            content.addView(Ui.spacer(c, 10));
        }
    }

    private View formCard() {
        Context c = activity;
        LinearLayout card = Ui.card(c);

        card.addView(Ui.label(c, "Предмет"));
        card.addView(Ui.spacer(c, 9));
        HorizontalScrollView scroll = new HorizontalScrollView(c);
        scroll.setHorizontalScrollBarEnabled(false);
        LinearLayout row = Ui.row(c, Gravity.CENTER_VERTICAL);
        scroll.addView(row);
        for (final Subjects.Meta meta : Subjects.all()) {
            TextView chip = Ui.chip(c, meta.label, meta.color, meta.id.equals(subject));
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            params.rightMargin = Palette.dp(c, 8f);
            chip.setLayoutParams(params);
            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    subject = meta.id;
                    rebuild();
                }
            });
            row.addView(chip);
        }
        card.addView(scroll, Ui.full());

        card.addView(Ui.spacer(c, 16));
        card.addView(Ui.label(c, "Уровень"));
        card.addView(Ui.spacer(c, 9));
        LinearLayout levels = Ui.row(c, Gravity.CENTER_VERTICAL);
        String[] ids = {"start", "basic", "advanced", "final"};
        for (final String id : ids) {
            TextView chip = Ui.chip(c, Subjects.level(id), Palette.PRIMARY, id.equals(level));
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            params.rightMargin = Palette.dp(c, 8f);
            chip.setLayoutParams(params);
            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    level = id;
                    rebuild();
                }
            });
            levels.addView(chip);
        }
        card.addView(levels, Ui.full());

        card.addView(Ui.spacer(c, 16));
        LinearLayout weeksRow = Ui.row(c, Gravity.CENTER_VERTICAL);
        weeksRow.addView(Ui.label(c, "Сколько недель"), new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        View minus = stepper(c, Glyph.MINUS, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                weeks = Math.max(3, weeks - 1);
                rebuild();
            }
        });
        TextView value = Ui.text(c, String.valueOf(weeks), 17f, Palette.TEXT, Palette.display(c));
        value.setGravity(Gravity.CENTER);
        value.setPadding(Palette.dp(c, 10f), 0, Palette.dp(c, 10f), 0);
        View plus = stepper(c, Glyph.PLUS, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                weeks = Math.min(12, weeks + 1);
                rebuild();
            }
        });
        weeksRow.addView(minus);
        weeksRow.addView(value);
        weeksRow.addView(plus);
        card.addView(weeksRow, Ui.full());

        return card;
    }

    private View stepper(Context c, int glyph, View.OnClickListener listener) {
        LinearLayout holder = Ui.row(c, Gravity.CENTER);
        holder.setBackground(Ui.pressable(c, 14f, Palette.SURFACE_SOFT, Palette.SURFACE_PRESS));
        holder.setLayoutParams(new LinearLayout.LayoutParams(Palette.dp(c, 42f), Palette.dp(c, 42f)));
        Glyph icon = new Glyph(c, glyph, Palette.TEXT);
        holder.addView(icon, new LinearLayout.LayoutParams(Palette.dp(c, 16f), Palette.dp(c, 16f)));
        holder.setOnClickListener(listener);
        return holder;
    }

    private View progressCard() {
        Context c = activity;
        Set<String> done = activity.store.done();
        int finished = plan.doneCount(done);
        int total = plan.tasks.size();

        LinearLayout card = Ui.card(c);
        LinearLayout top = Ui.row(c, Gravity.CENTER_VERTICAL);
        TextView value = Ui.text(c, finished + " / " + total, 26f, Palette.TEXT, Palette.display(c));
        top.addView(value, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.deadlinePill(c,
                Math.round(100f * finished / Math.max(1, total)) + "%", 99));
        card.addView(top, Ui.full());

        card.addView(Ui.spacer(c, 12));
        card.addView(Ui.progressBar(c, finished / (float) Math.max(1, total), Palette.PRIMARY),
                Ui.full());

        TextView caption = Ui.text(c, Subjects.label(plan.subject) + " · " + plan.weeks + " "
                + NowScreen.weeksWord(plan.weeks) + " · " + Subjects.level(plan.level),
                12f, Palette.MUTED, Palette.body(c));
        caption.setPadding(0, Palette.dp(c, 12f), 0, 0);
        card.addView(caption, Ui.full());
        return card;
    }

    private View weekCard(final Plan.Task task) {
        Context c = activity;
        final boolean done = activity.store.done().contains(plan.key(task.week));

        LinearLayout card = Ui.row(c, Gravity.TOP);
        card.setPadding(Palette.dp(c, 14f), Palette.dp(c, 14f), Palette.dp(c, 14f), Palette.dp(c, 14f));
        card.setBackground(Ui.pressable(c, 22f,
                done ? Palette.MINT_SOFT : Palette.SURFACE, Palette.SURFACE_PRESS));
        card.setElevation(Palette.dpf(c, 1.2f));

        Glyph check = new Glyph(c, Glyph.CHECK, done ? Palette.WHITE : 0x00000000);
        check.setBackground(done
                ? Palette.round(c, Palette.MINT, 99f)
                : Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE_STRONG, 99f));
        int pad = Palette.dp(c, 8f);
        check.setPadding(pad, pad, pad, pad);
        LinearLayout.LayoutParams checkParams = new LinearLayout.LayoutParams(
                Palette.dp(c, 30f), Palette.dp(c, 30f));
        checkParams.rightMargin = Palette.dp(c, 12f);
        card.addView(check, checkParams);

        LinearLayout texts = Ui.column(c);
        texts.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView week = Ui.text(c, "Неделя " + task.week, 11f,
                done ? Palette.MINT : Palette.MUTED, Palette.medium(c));
        texts.addView(week);

        TextView title = Ui.text(c, task.title, 15.5f, Palette.TEXT, Palette.medium(c));
        title.setPadding(0, Palette.dp(c, 3f), 0, 0);
        texts.addView(title);

        TextView focus = Ui.text(c, task.focus, 12.5f, Palette.TEXT_SOFT, Palette.body(c));
        focus.setPadding(0, Palette.dp(c, 4f), 0, 0);
        texts.addView(focus);

        for (int i = 0; i < task.actions.size(); i++) {
            TextView action = Ui.text(c, "•  " + task.actions.get(i), 12f,
                    Palette.MUTED, Palette.body(c));
            action.setPadding(0, Palette.dp(c, 5f), 0, 0);
            action.setMaxLines(2);
            action.setEllipsize(android.text.TextUtils.TruncateAt.END);
            texts.addView(action);
        }
        card.addView(texts);

        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.store.toggleDone(plan.key(task.week));
                v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                rebuild();
            }
        });
        return card;
    }

    private View emptyState(Context c) {
        LinearLayout box = Ui.column(c);
        box.setGravity(Gravity.CENTER);
        box.setPadding(0, Palette.dp(c, 36f), 0, Palette.dp(c, 36f));

        TextView title = Ui.text(c, "Маршрута пока нет", 17f, Palette.TEXT, Palette.display(c));
        box.addView(title);

        TextView hint = Ui.text(c,
                "Выберите предмет, уровень и число недель — план соберётся из базы",
                12.5f, Palette.MUTED, Palette.body(c));
        hint.setGravity(Gravity.CENTER);
        hint.setPadding(Palette.dp(c, 24f), Palette.dp(c, 8f), Palette.dp(c, 24f), 0);
        box.addView(hint);
        return box;
    }
}
