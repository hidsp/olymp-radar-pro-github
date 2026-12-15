package ru.olympradar.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;

/** Корень приложения: фон, три экрана, навигация и карточка материала. */
public class MainActivity extends Activity implements NavBar.Listener {

    Catalog catalog;
    Store store;

    private FrameLayout content;
    private FrameLayout navWrap;
    private NavBar nav;
    private DetailSheet detail;

    private BaseScreen baseScreen;
    private PlanScreen planScreen;
    private int tab;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        store = new Store(this);
        Palette.apply(store.dark());
        if (savedInstanceState != null) tab = savedInstanceState.getInt("tab", 0);
        catalog = Catalog.load(this);

        setupWindow();

        FrameLayout stage = new FrameLayout(this);
        stage.setBackgroundColor(Palette.BG);
        stage.addView(new Backdrop(this), new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        content = new FrameLayout(this);
        stage.addView(content, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        navWrap = new FrameLayout(this);
        navWrap.setElevation(Palette.dpf(this, 12f));
        FrameLayout.LayoutParams navParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                android.view.Gravity.BOTTOM);
        stage.addView(navWrap, navParams);

        nav = new NavBar(this);
        nav.setListener(this);
        FrameLayout.LayoutParams innerParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Palette.dp(this, 62f));
        navWrap.addView(nav, innerParams);

        detail = new DetailSheet(this);
        stage.addView(detail.view());

        setContentView(stage);

        navWrap.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int top = 0;
                int bottom = 0;
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                    top = bars.top;
                    bottom = bars.bottom;
                } else {
                    top = insets.getSystemWindowInsetTop();
                    bottom = insets.getSystemWindowInsetBottom();
                }
                content.setPadding(0, top, 0, 0);
                v.setPadding(Palette.dp(MainActivity.this, 16f), 0,
                        Palette.dp(MainActivity.this, 16f), bottom + Palette.dp(MainActivity.this, 12f));
                return insets;
            }
        });

        showTab(tab, false);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putInt("tab", tab);
    }

    private void setupWindow() {
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (!Palette.isDark()) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
        getWindow().setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
    }

    void toggleTheme() {
        store.setDark(!Palette.isDark());
        recreate();
    }

    @Override
    public void onTab(int index) {
        showTab(index, true);
    }

    void switchTab(int index) {
        showTab(index, true);
    }

    private void showTab(int index, boolean animate) {
        tab = index;
        View view;
        if (index == 1) {
            if (baseScreen == null) baseScreen = new BaseScreen(this);
            baseScreen.refresh();
            view = baseScreen.view();
        } else if (index == 2) {
            if (planScreen == null) planScreen = new PlanScreen(this);
            view = planScreen.view();
        } else {
            view = NowScreen.build(this);
        }

        content.removeAllViews();
        content.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        if (animate) {
            view.setAlpha(0f);
            view.setTranslationY(Palette.dpf(this, 14f));
            view.animate().alpha(1f).translationY(0f).setDuration(260).start();
        }
        nav.setCurrent(index, animate);
    }

    void openDetail(Model model) {
        detail.show(model);
    }

    void toggleSaved(Model model) {
        store.toggleSaved(model.id);
        if (tab == 1 && baseScreen != null) baseScreen.refresh();
    }

    void openLink(String url) {
        if (url == null || url.isEmpty()) {
            Toast.makeText(this, "У этого материала нет ссылки", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Не нашлось приложения, чтобы открыть ссылку", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onBackPressed() {
        if (detail != null && detail.isVisible()) {
            detail.hide();
            return;
        }
        if (tab != 0) {
            showTab(0, true);
            return;
        }
        if (baseScreen != null) baseScreen.hideKeyboard();
        super.onBackPressed();
    }
}
