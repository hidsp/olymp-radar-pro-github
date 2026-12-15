package ru.olympradar.app;

import android.content.Context;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Карточка материала: выезжает снизу, закрывается по фону или кнопкой «назад». */
final class DetailSheet {

    private final MainActivity activity;
    private final FrameLayout overlay;
    private final LinearLayout sheet;
    private final ScrollView scroller;
    private boolean visible;

    DetailSheet(MainActivity activity) {
        this.activity = activity;
        Context c = activity;

        overlay = new FrameLayout(c);
        overlay.setLayoutParams(new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        overlay.setVisibility(View.GONE);

        View scrim = new View(c);
        scrim.setBackgroundColor(0x66131F38);
        scrim.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hide();
            }
        });
        overlay.addView(scrim, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        sheet = Ui.column(c);
        GradientDrawable background = new GradientDrawable();
        background.setColor(Palette.SURFACE);
        float r = Palette.dpf(c, 28f);
        background.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        background.setStroke(Math.max(1, Palette.dp(c, 1f)), Palette.STROKE);
        sheet.setBackground(background);

        FrameLayout.LayoutParams sheetParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        overlay.addView(sheet, sheetParams);

        View handle = new View(c);
        handle.setBackground(Palette.round(c, Palette.STROKE_STRONG, 99f));
        LinearLayout.LayoutParams handleParams = new LinearLayout.LayoutParams(
                Palette.dp(c, 42f), Palette.dp(c, 4f));
        handleParams.gravity = Gravity.CENTER_HORIZONTAL;
        handleParams.topMargin = Palette.dp(c, 10f);
        sheet.addView(handle, handleParams);

        scroller = new ScrollView(c);
        scroller.setVerticalScrollBarEnabled(false);
        LinearLayout.LayoutParams scrollerParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        scrollerParams.bottomMargin = Palette.dp(c, 18f);
        sheet.addView(scroller, scrollerParams);

        sheet.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                // клик по самой карточке не закрывает её
            }
        });
    }

    View view() {
        return overlay;
    }

    boolean isVisible() {
        return visible;
    }

    void show(final Model model) {
        Context c = activity;
        scroller.removeAllViews();
        LinearLayout content = Ui.column(c);
        content.setPadding(Palette.dp(c, 20f), Palette.dp(c, 14f), Palette.dp(c, 20f), Palette.dp(c, 4f));
        scroller.addView(content);

        LinearLayout tags = Ui.row(c, Gravity.CENTER_VERTICAL);
        tags.addView(Ui.chip(c, Subjects.label(model.subject), Subjects.color(model.subject), true));
        TextView level = Ui.chip(c, Subjects.level(model.level), Palette.PRIMARY, false);
        LinearLayout.LayoutParams levelParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        levelParams.leftMargin = Palette.dp(c, 8f);
        tags.addView(level, levelParams);
        content.addView(tags);

        TextView title = Ui.text(c, model.title, 21f, Palette.TEXT, Palette.display(c));
        title.setLineSpacing(Palette.dpf(c, 2f), 1f);
        title.setPadding(0, Palette.dp(c, 12f), 0, 0);
        content.addView(title);

        LinearLayout metaRow = Ui.row(c, Gravity.CENTER_VERTICAL);
        metaRow.setPadding(0, Palette.dp(c, 10f), 0, 0);
        metaRow.addView(Ui.iconBadge(c, model, 28f, 13f));
        TextView meta = Ui.text(c, Ui.metaLine(model), 12f, Palette.MUTED, Palette.body(c));
        meta.setPadding(Palette.dp(c, 8f), 0, 0, 0);
        metaRow.addView(meta);
        content.addView(metaRow);

        if (!model.desc.isEmpty()) {
            TextView desc = Ui.text(c, model.desc, 14f, Palette.TEXT_SOFT, Palette.body(c));
            desc.setLineSpacing(Palette.dpf(c, 5f), 1f);
            desc.setPadding(0, Palette.dp(c, 14f), 0, 0);
            content.addView(desc);
        }

        if (!model.status.isEmpty()) {
            LinearLayout statusBox = Ui.column(c);
            statusBox.setPadding(Palette.dp(c, 14f), Palette.dp(c, 12f),
                    Palette.dp(c, 14f), Palette.dp(c, 12f));
            statusBox.setBackground(Palette.round(c, Palette.SURFACE_SOFT, 16f));
            LinearLayout.LayoutParams statusParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            statusParams.topMargin = Palette.dp(c, 14f);
            statusBox.addView(Ui.label(c, "Статус"));
            TextView status = Ui.text(c, model.status, 13f, Palette.TEXT, Palette.body(c));
            status.setPadding(0, Palette.dp(c, 6f), 0, 0);
            statusBox.addView(status);
            content.addView(statusBox, statusParams);
        }

        if (!model.tags.isEmpty()) {
            TextView tagsLine = Ui.text(c, Ui.joinTags(model.tags), 11.5f, Palette.FAINT,
                    Palette.body(c));
            tagsLine.setPadding(0, Palette.dp(c, 14f), 0, 0);
            content.addView(tagsLine);
        }

        LinearLayout actions = Ui.row(c, Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams actionsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        actionsParams.topMargin = Palette.dp(c, 20f);

        TextView open = Ui.primaryButton(c, model.url.isEmpty() ? "Ссылки нет" : "Открыть материал");
        open.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.openLink(model.url);
            }
        });
        actions.addView(open, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        final TextView favorite = Ui.text(c, activity.store.isSaved(model.id) ? "★" : "☆",
                22f, activity.store.isSaved(model.id) ? Palette.AMBER : Palette.FAINT, Palette.body(c));
        favorite.setGravity(Gravity.CENTER);
        favorite.setBackground(Ui.pressable(c, 18f, Palette.SURFACE, Palette.SURFACE_PRESS));
        LinearLayout.LayoutParams favParams = new LinearLayout.LayoutParams(
                Palette.dp(c, 54f), Palette.dp(c, 52f));
        favParams.leftMargin = Palette.dp(c, 10f);
        favorite.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                activity.toggleSaved(model);
                boolean saved = activity.store.isSaved(model.id);
                favorite.setText(saved ? "★" : "☆");
                favorite.setTextColor(saved ? Palette.AMBER : Palette.FAINT);
                v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
            }
        });
        actions.addView(favorite, favParams);

        content.addView(actions, actionsParams);

        overlay.setVisibility(View.VISIBLE);
        visible = true;
        FrameLayout.LayoutParams sheetParams = (FrameLayout.LayoutParams) sheet.getLayoutParams();
        int widthPx = activity.getResources().getDisplayMetrics().widthPixels;
        int maxHeight = (int) (activity.getResources().getDisplayMetrics().heightPixels * 0.84f);
        int contentHeight = 0;
        View body = scroller.getChildAt(0);
        if (body != null) {
            body.measure(View.MeasureSpec.makeMeasureSpec(widthPx, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
            contentHeight = body.getMeasuredHeight();
        }
        int natural = contentHeight + Palette.dp(activity, 34f);
        sheetParams.height = Math.max(Palette.dp(activity, 220f), Math.min(natural, maxHeight));
        sheet.setLayoutParams(sheetParams);
        overlay.setAlpha(0f);
        overlay.animate().alpha(1f).setDuration(180).start();
        sheet.setTranslationY(Palette.dpf(c, 260f));
        sheet.animate().translationY(0f).setDuration(300)
                .setInterpolator(new android.view.animation.DecelerateInterpolator(1.4f)).start();
    }

    void hide() {
        if (!visible) return;
        visible = false;
        sheet.animate().translationY(sheet.getHeight()).setDuration(220).start();
        overlay.animate().alpha(0f).setDuration(200).withEndAction(new Runnable() {
            @Override
            public void run() {
                overlay.setVisibility(View.GONE);
            }
        }).start();
    }
}
