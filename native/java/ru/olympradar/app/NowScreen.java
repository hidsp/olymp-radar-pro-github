package ru.olympradar.app;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Главный экран — учебный дэшборд: ближайший дедлайн, состояние плана, подборки. */
final class NowScreen {

    private NowScreen() {
    }

    static View build(final MainActivity activity) {
        final Context c = activity;
        final Date now = new Date();

        ScrollView scroll = new ScrollView(c);
        scroll.setClipToPadding(false);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setPadding(0, 0, 0, Palette.dp(c, 104f));

        LinearLayout root = Ui.column(c);
        root.setPadding(Palette.dp(c, 18f), Palette.dp(c, 10f), Palette.dp(c, 18f), 0);
        scroll.addView(root, Ui.full());

        int step = 0;
        View header = header(activity, now);
        Ui.appear(header, 0);
        root.addView(header, Ui.full());

        List<Model> active = activity.catalog.activeOlympiads(now);
        if (!active.isEmpty()) {
            root.addView(Ui.spacer(c, 18));
            View hero = heroCard(activity, active.get(0), now);
            Ui.appear(hero, 60);
            root.addView(hero, Ui.full());
        }

        root.addView(Ui.spacer(c, 12));
        View plan = planCard(activity);
        Ui.appear(plan, 110);
        root.addView(plan, Ui.full());

        root.addView(Ui.spacer(c, 12));
        View stats = statsCard(c, activity.catalog, active.size());
        Ui.appear(stats, 160);
        root.addView(stats, Ui.full());

        if (active.size() > 1) {
            root.addView(Ui.spacer(c, 24));
            View title = sectionRow(c, "Идёт сейчас", String.valueOf(active.size()));
            Ui.appear(title, 200);
            root.addView(title, Ui.full());
            root.addView(Ui.spacer(c, 12));

            HorizontalScrollView rail = new HorizontalScrollView(c);
            rail.setClipToPadding(false);
            rail.setHorizontalScrollBarEnabled(false);
            LinearLayout cards = Ui.row(c, Gravity.TOP);
            cards.setPadding(0, 0, Palette.dp(c, 6f), Palette.dp(c, 4f));
            for (int i = 0; i < active.size(); i++) {
                View card = activeCard(activity, active.get(i), now);
                LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                        Palette.dp(c, 172f), ViewGroup.LayoutParams.WRAP_CONTENT);
                params.rightMargin = Palette.dp(c, 10f);
                cards.addView(card, params);
                Ui.appear(card, 230 + i * 30L);
            }
            rail.addView(cards);
            root.addView(rail, Ui.full());
        }

        root.addView(Ui.spacer(c, 24));
        View picks = sectionRow(c, "Полезное для старта", "из базы");
        Ui.appear(picks, 260);
        root.addView(picks, Ui.full());
        root.addView(Ui.spacer(c, 12));

        List<Model> materials = activity.catalog.items;
        int shown = 0;
        for (int i = 0; i < materials.size() && shown < 5; i++) {
            final Model m = materials.get(i);
            if (m.isOlympiad()) continue;
            View row = Ui.materialRow(activity, m, activity.store.isSaved(m.id),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            activity.openDetail(m);
                        }
                    },
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            activity.toggleSaved(m);
                        }
                    });
            LinearLayout.LayoutParams params = Ui.full();
            params.bottomMargin = Palette.dp(c, 8f);
            root.addView(row, params);
            Ui.appear(row, 290 + shown * 40L);
            shown++;
            step++;
        }

        root.addView(Ui.spacer(c, 18));
        TextView footer = Ui.text(c, "База проверена " + activity.catalog.checkedAt, 11.5f,
                Palette.FAINT, Palette.body(c));
        footer.setGravity(Gravity.CENTER);
        root.addView(footer, Ui.full());

        return scroll;
    }

    private static View header(MainActivity activity, Date now) {
        Context c = activity;
        LinearLayout box = Ui.column(c);

        LinearLayout top = Ui.row(c, Gravity.CENTER_VERTICAL);
        top.addView(Ui.text(c, "Привет!", 13.5f, Palette.MUTED, Palette.medium(c)),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.themeButton(activity));
        box.addView(top, Ui.full());

        LinearLayout row = Ui.row(c, Gravity.CENTER_VERTICAL);
        TextView title = Ui.text(c, "Куда движемся?", 26f, Palette.TEXT, Palette.display(c));
        row.addView(title, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        SimpleDateFormat format = new SimpleDateFormat("d MMM", new Locale("ru"));
        TextView date = Ui.text(c, format.format(now), 12f, Palette.TEXT_SOFT, Palette.medium(c));
        date.setPadding(Palette.dp(c, 11f), Palette.dp(c, 7f), Palette.dp(c, 11f), Palette.dp(c, 7f));
        date.setBackground(Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE, 99f));
        row.addView(date);

        LinearLayout.LayoutParams rowParams = Ui.full();
        rowParams.topMargin = Palette.dp(c, 6f);
        box.addView(row, rowParams);
        return box;
    }

    private static View heroCard(final MainActivity activity, final Model model, Date now) {
        final Context c = activity;
        LinearLayout card = Ui.card(c);

        LinearLayout top = Ui.row(c, Gravity.CENTER_VERTICAL);
        top.addView(Ui.label(c, "Ближайший дедлайн"),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        Date deadline = activity.catalog.deadline(model, now);
        int days = Catalog.daysLeft(deadline, now);
        top.addView(Ui.deadlinePill(c, days <= 0 ? "сегодня" : "через " + days + " "
                + NowScreen.daysWord(days), days));
        card.addView(top, Ui.full());

        TextView title = Ui.text(c, model.title, 17f, Palette.TEXT, Palette.medium(c));
        title.setMaxLines(2);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setPadding(0, Palette.dp(c, 10f), 0, 0);
        card.addView(title, Ui.full());

        LinearLayout metaRow = Ui.row(c, Gravity.CENTER_VERTICAL);
        metaRow.setPadding(0, Palette.dp(c, 8f), 0, 0);
        TextView icon = Ui.iconBadge(c, model, 26f, 12f);
        metaRow.addView(icon);
        TextView meta = Ui.text(c, Ui.metaLine(model), 12f, Palette.MUTED, Palette.body(c));
        meta.setPadding(Palette.dp(c, 8f), 0, 0, 0);
        meta.setMaxLines(1);
        meta.setEllipsize(android.text.TextUtils.TruncateAt.END);
        metaRow.addView(meta, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(metaRow, Ui.full());

        TextView open = Ui.text(c, "Открыть карточку  →", 13.5f, Palette.PRIMARY, Palette.medium(c));
        open.setPadding(0, Palette.dp(c, 12f), 0, Palette.dp(c, 2f));
        open.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.openDetail(model);
            }
        });
        card.addView(open);
        return card;
    }

    private static View planCard(final MainActivity activity) {
        final Context c = activity;
        LinearLayout card = Ui.card(c);
        Plan plan = Store.decode(activity.store.planJson());

        card.addView(Ui.label(c, "Мой план подготовки"), Ui.full());
        card.addView(Ui.spacer(c, 8));

        if (plan == null) {
            card.addView(Ui.text(c, "Собери маршрут за минуту", 17f, Palette.TEXT,
                    Palette.medium(c)), Ui.full());
            card.addView(Ui.spacer(c, 5));
            card.addView(Ui.text(c, "Предмет, уровень и срок — материалы подберутся из базы",
                    12.5f, Palette.MUTED, Palette.body(c)), Ui.full());
            card.addView(Ui.spacer(c, 14));
            card.addView(button(c, "Собрать план", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    activity.switchTab(2);
                }
            }), Ui.full());
            return card;
        }

        int total = plan.tasks.size();
        int done = 0;
        for (int i = 0; i < total; i++) {
            if (activity.store.done().contains(plan.subject + ":" + plan.tasks.get(i).week
                    + ":" + plan.tasks.get(i).title)) done++;
        }

        LinearLayout row = Ui.row(c, Gravity.CENTER_VERTICAL);
        TextView name = Ui.text(c, Subjects.label(plan.subject) + " · " + plan.weeks + " "
                + weeksWord(plan.weeks), 17f, Palette.TEXT, Palette.medium(c));
        row.addView(name, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(Ui.deadlinePill(c, done + " из " + total, 99));
        card.addView(row, Ui.full());

        card.addView(Ui.spacer(c, 12));
        card.addView(Ui.progressBar(c, total == 0 ? 0f : (float) done / total, Palette.PRIMARY),
                Ui.full());
        card.addView(Ui.spacer(c, 9));
        card.addView(Ui.text(c, done == 0 ? "Пока ни одна неделя не закрыта"
                : "Закрыто " + done + " из " + total + " недель", 12f, Palette.MUTED,
                Palette.body(c)), Ui.full());
        card.addView(Ui.spacer(c, 12));
        card.addView(button(c, "Открыть план", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.switchTab(2);
            }
        }), Ui.full());
        return card;
    }

    private static View statsCard(Context c, Catalog catalog, int active) {
        LinearLayout card = Ui.card(c);
        LinearLayout row = Ui.row(c, Gravity.CENTER_VERTICAL);
        row.addView(metric(c, String.valueOf(catalog.items.size()),
                materialWord(catalog.items.size())), weight(c));
        row.addView(metric(c, String.valueOf(catalog.subjectCount()), "предметов"), weight(c));
        row.addView(metric(c, String.valueOf(active), "идут сейчас"), weight(c));
        card.addView(row, Ui.full());
        return card;
    }

    private static View metric(Context c, String value, String caption) {
        LinearLayout column = Ui.column(c);
        column.addView(Ui.text(c, value, 22f, Palette.TEXT, Palette.display(c)));
        TextView label = Ui.text(c, caption, 11.5f, Palette.MUTED, Palette.body(c));
        label.setPadding(0, Palette.dp(c, 3f), 0, 0);
        column.addView(label);
        return column;
    }

    private static View activeCard(final MainActivity activity, final Model model, Date now) {
        final Context c = activity;
        LinearLayout card = Ui.card(c);
        card.setPadding(Palette.dp(c, 14f), Palette.dp(c, 14f),
                Palette.dp(c, 14f), Palette.dp(c, 13f));

        LinearLayout top = Ui.row(c, Gravity.CENTER_VERTICAL);
        top.addView(Ui.dot(c, Subjects.color(model.subject), 7), new LinearLayout.LayoutParams(
                Palette.dp(c, 7f), Palette.dp(c, 7f)));
        TextView subject = Ui.text(c, Subjects.label(model.subject), 11.5f, Palette.MUTED,
                Palette.medium(c));
        subject.setPadding(Palette.dp(c, 6f), 0, 0, 0);
        top.addView(subject);
        card.addView(top, Ui.full());

        TextView title = Ui.text(c, model.title, 14.5f, Palette.TEXT, Palette.medium(c));
        title.setMaxLines(3);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setPadding(0, Palette.dp(c, 8f), 0, 0);
        card.addView(title, Ui.full());

        card.addView(Ui.spacer(c, 10));
        Date deadline = activity.catalog.deadline(model, now);
        int days = Catalog.daysLeft(deadline, now);
        View pill = Ui.deadlinePill(c, days <= 0 ? "сегодня" : days + " " + daysWord(days), days);
        LinearLayout.LayoutParams pillParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        card.addView(pill, pillParams);

        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.openDetail(model);
            }
        });
        return card;
    }

    private static View sectionRow(Context c, String title, String hint) {
        LinearLayout row = Ui.row(c, Gravity.CENTER_VERTICAL);
        row.addView(Ui.sectionTitle(c, title),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(Ui.text(c, hint, 12f, Palette.FAINT, Palette.medium(c)));
        return row;
    }

    private static TextView button(Context c, String value, View.OnClickListener listener) {
        TextView button = Ui.primaryButton(c, value);
        button.setOnClickListener(listener);
        return button;
    }

    private static LinearLayout.LayoutParams weight(Context c) {
        return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
    }

    static String materialWord(int count) {
        int mod100 = count % 100;
        int mod10 = count % 10;
        if (mod100 >= 11 && mod100 <= 14) return "материалов";
        if (mod10 == 1) return "материал";
        if (mod10 >= 2 && mod10 <= 4) return "материала";
        return "материалов";
    }

    static String daysWord(int days) {
        int mod100 = days % 100;
        int mod10 = days % 10;
        if (mod100 >= 11 && mod100 <= 14) return "дней";
        if (mod10 == 1) return "день";
        if (mod10 >= 2 && mod10 <= 4) return "дня";
        return "дней";
    }

    static String weeksWord(int weeks) {
        int mod100 = weeks % 100;
        int mod10 = weeks % 10;
        if (mod100 >= 11 && mod100 <= 14) return "недель";
        if (mod10 == 1) return "неделя";
        if (mod10 >= 2 && mod10 <= 4) return "недели";
        return "недель";
    }
}
