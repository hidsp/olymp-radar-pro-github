package ru.olympradar.app;

import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InputMethodManager;
import android.widget.AdapterView;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Каталог: поиск, фильтры по предметам и список материалов с отметкой «в избранное». */
final class BaseScreen {

    private final MainActivity activity;
    private final FrameLayout root;
    private final ListView list;
    private final TextView count;
    private final EditText input;
    private final LinearLayout chips;
    private final TextView empty;
    private final Adapter adapter = new Adapter();
    private final List<Model> shown = new ArrayList<>();

    private String subject;
    private boolean onlySaved;

    BaseScreen(MainActivity activity) {
        this.activity = activity;
        Context c = activity;
        root = new FrameLayout(c);

        LinearLayout column = Ui.column(c);
        column.setPadding(Palette.dp(c, 18f), Palette.dp(c, 10f), Palette.dp(c, 18f), 0);
        root.addView(column, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout header = Ui.row(c, Gravity.CENTER_VERTICAL);
        header.addView(Ui.heading(c, "Каталог"),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(Ui.themeButton(activity));
        column.addView(header, Ui.full());

        count = Ui.text(c, "", 12f, Palette.MUTED, Palette.medium(c));
        count.setPadding(0, Palette.dp(c, 4f), 0, 0);
        column.addView(count, Ui.full());

        column.addView(Ui.spacer(c, 14));

        FrameLayout searchBox = new FrameLayout(c);
        searchBox.setBackground(Palette.roundStroke(c, Palette.SURFACE, Palette.STROKE, 16f));
        searchBox.setElevation(Palette.dpf(c, 1f));

        Glyph glass = new Glyph(c, Glyph.SEARCH, Palette.FAINT);
        FrameLayout.LayoutParams glassParams = new FrameLayout.LayoutParams(
                Palette.dp(c, 18f), Palette.dp(c, 18f), Gravity.START | Gravity.CENTER_VERTICAL);
        glassParams.leftMargin = Palette.dp(c, 15f);
        searchBox.addView(glass, glassParams);

        input = new EditText(c);
        input.setBackground(null);
        input.setHint("Олимпиада, предмет, тема");
        input.setHintTextColor(Palette.FAINT);
        input.setTextColor(Palette.TEXT);
        input.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 14f);
        input.setSingleLine(true);
        input.setTypeface(Palette.body(c));
        input.setPadding(Palette.dp(c, 45f), 0, Palette.dp(c, 14f), 0);
        input.setMinHeight(Palette.dp(c, 48f));
        searchBox.addView(input, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Palette.dp(c, 48f)));
        column.addView(searchBox, Ui.full());

        column.addView(Ui.spacer(c, 12));

        HorizontalScrollView rail = new HorizontalScrollView(c);
        rail.setHorizontalScrollBarEnabled(false);
        rail.setClipToPadding(false);
        chips = Ui.row(c, Gravity.CENTER_VERTICAL);
        chips.setPadding(0, 0, Palette.dp(c, 6f), 0);
        rail.addView(chips);
        column.addView(rail, Ui.full());

        column.addView(Ui.spacer(c, 10));

        list = new ListView(c);
        list.setDivider(new ColorDrawable(Color.TRANSPARENT));
        list.setDividerHeight(Palette.dp(c, 8f));
        list.setSelector(new ColorDrawable(Color.TRANSPARENT));
        list.setClipToPadding(false);
        list.setPadding(0, 0, 0, Palette.dp(c, 104f));
        list.setVerticalScrollBarEnabled(false);
        list.setAdapter(adapter);
        list.setOnItemClickListener(new AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(AdapterView<?> parent, View view, int position, long id) {
                if (position < shown.size()) activity.openDetail(shown.get(position));
            }
        });
        column.addView(list, Ui.fullWeight());

        empty = Ui.text(c, "Ничего не нашлось\nПопробуйте другой запрос или сбросьте фильтр",
                14f, Palette.MUTED, Palette.body(c));
        empty.setGravity(Gravity.CENTER);
        empty.setVisibility(View.GONE);
        column.addView(empty, Ui.fullWeight());

        input.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                refresh();
            }
        });

        buildChips();
        refresh();
    }

    View view() {
        return root;
    }

    void hideKeyboard() {
        InputMethodManager manager = (InputMethodManager) activity.getSystemService(Context.INPUT_METHOD_SERVICE);
        if (manager != null) manager.hideSoftInputFromWindow(input.getWindowToken(), 0);
    }

    private void buildChips() {
        Context c = activity;
        chips.removeAllViews();

        chips.addView(chip("Всё", subject == null && !onlySaved, Palette.PRIMARY,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        subject = null;
                        onlySaved = false;
                        buildChips();
                        refresh();
                    }
                }), chipParams());

        chips.addView(chip("Избранное", onlySaved, Palette.AMBER, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                onlySaved = !onlySaved;
                buildChips();
                refresh();
            }
        }), chipParams());

        for (Subjects.Meta meta : Subjects.all()) {
            final String id = meta.id;
            chips.addView(chip(meta.label, id.equals(subject), Subjects.color(id),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            subject = id.equals(subject) ? null : id;
                            onlySaved = false;
                            buildChips();
                            refresh();
                        }
                    }), chipParams());
        }
    }

    private TextView chip(String label, boolean active, int tint, View.OnClickListener listener) {
        TextView chip = Ui.chip(activity, label, tint, active);
        chip.setOnClickListener(listener);
        return chip;
    }

    private LinearLayout.LayoutParams chipParams() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.rightMargin = Palette.dp(activity, 8f);
        return params;
    }

    void refresh() {
        String text = input.getText().toString();
        List<Model> result = activity.catalog.query(text, subject, Collections.<String>emptySet(),
                onlySaved, activity.store);
        shown.clear();
        shown.addAll(result);

        count.setText(result.size() + " " + NowScreen.materialWord(result.size()));
        boolean blank = result.isEmpty();
        empty.setVisibility(blank ? View.VISIBLE : View.GONE);
        list.setVisibility(blank ? View.GONE : View.VISIBLE);
        adapter.notifyDataSetChanged();
    }

    private final class Adapter extends BaseAdapter {
        @Override
        public int getCount() {
            return shown.size();
        }

        @Override
        public Object getItem(int position) {
            return shown.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            final Model model = shown.get(position);
            View row = convertView;
            if (row == null) {
                row = Ui.materialRow(activity, model, activity.store.isSaved(model.id),
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                Model m = (Model) v.getTag();
                                if (m != null) activity.openDetail(m);
                            }
                        },
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                Model m = (Model) v.getTag();
                                if (m != null) activity.toggleSaved(m);
                            }
                        });
            }
            row.setTag(model);

            TextView icon = (TextView) row.findViewWithTag("icon");
            if (icon != null) {
                int color = Subjects.color(model.subject);
                icon.setText(Subjects.label(model.subject).substring(0, 1).toUpperCase());
                icon.setTextColor(color);
                icon.setBackground(Palette.round(activity, Palette.tint(color), 20f));
            }

            TextView title = (TextView) row.findViewWithTag("title");
            if (title != null) title.setText(model.title);

            TextView meta = (TextView) row.findViewWithTag("meta");
            if (meta != null) meta.setText(Ui.metaLine(model));

            TextView badge = (TextView) row.findViewWithTag("badge");
            if (badge != null) {
                boolean saved = activity.store.isSaved(model.id);
                badge.setText(saved ? "★" : "☆");
                badge.setTextColor(saved ? Palette.AMBER : Palette.FAINT);
                View star = badge;
                star.setTag(model);
            }
            return row;
        }
    }
}
