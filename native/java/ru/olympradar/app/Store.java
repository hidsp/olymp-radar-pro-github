package ru.olympradar.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Всё, что приложение помнит между запусками: избранное, черновик плана, выбранный предмет. */
final class Store {

    private static final String FILE = "olympradar";
    private static final String FAVORITES = "favorites";
    private static final String PLAN = "plan";
    private static final String DONE = "plan_done";
    private static final String SUBJECT = "subject";
    private static final String DARK = "theme_dark";

    private final SharedPreferences prefs;

    Store(Context context) {
        prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    Set<String> favorites() {
        return new HashSet<>(prefs.getStringSet(FAVORITES, new HashSet<String>()));
    }

    boolean isSaved(String id) {
        return favorites().contains(id);
    }

    void toggleSaved(String id) {
        Set<String> set = favorites();
        if (!set.remove(id)) set.add(id);
        prefs.edit().putStringSet(FAVORITES, set).apply();
    }

    String subject() {
        return prefs.getString(SUBJECT, "math");
    }

    boolean dark() {
        return prefs.getBoolean(DARK, true);
    }

    void setDark(boolean value) {
        prefs.edit().putBoolean(DARK, value).apply();
    }

    void setSubject(String subject) {
        prefs.edit().putString(SUBJECT, subject).apply();
    }

    String planJson() {
        return prefs.getString(PLAN, null);
    }

    void savePlan(String json) {
        prefs.edit().putString(PLAN, json).putStringSet(DONE, new HashSet<String>()).apply();
    }

    Set<String> done() {
        return new HashSet<>(prefs.getStringSet(DONE, new HashSet<String>()));
    }

    void toggleDone(String key) {
        Set<String> set = done();
        if (!set.remove(key)) set.add(key);
        prefs.edit().putStringSet(DONE, set).apply();
    }

    static String encode(Plan plan) {
        try {
            JSONObject root = new JSONObject();
            root.put("subject", plan.subject);
            root.put("level", plan.level);
            root.put("weeks", plan.weeks);
            JSONArray tasks = new JSONArray();
            for (int i = 0; i < plan.tasks.size(); i++) {
                Plan.Task task = plan.tasks.get(i);
                JSONObject o = new JSONObject();
                o.put("week", task.week);
                o.put("title", task.title);
                o.put("focus", task.focus);
                JSONArray actions = new JSONArray();
                for (String a : task.actions) actions.put(a);
                o.put("actions", actions);
                JSONArray ids = new JSONArray();
                for (String id : task.materialIds) ids.put(id);
                o.put("ids", ids);
                tasks.put(o);
            }
            root.put("tasks", tasks);
            return root.toString();
        } catch (Exception e) {
            return null;
        }
    }

    static Plan decode(String json) {
        if (json == null) return null;
        try {
            JSONObject root = new JSONObject(json);
            Plan plan = new Plan();
            plan.subject = root.optString("subject", "math");
            plan.level = root.optString("level", "basic");
            plan.weeks = root.optInt("weeks", 6);
            JSONArray tasks = root.optJSONArray("tasks");
            if (tasks == null) return null;
            for (int i = 0; i < tasks.length(); i++) {
                JSONObject o = tasks.optJSONObject(i);
                if (o == null) continue;
                Plan.Task task = new Plan.Task();
                task.week = o.optInt("week", i + 1);
                task.title = o.optString("title");
                task.focus = o.optString("focus");
                JSONArray actions = o.optJSONArray("actions");
                if (actions != null) {
                    for (int a = 0; a < actions.length(); a++) task.actions.add(actions.optString(a));
                }
                JSONArray ids = o.optJSONArray("ids");
                if (ids != null) {
                    for (int a = 0; a < ids.length(); a++) task.materialIds.add(ids.optString(a));
                }
                plan.tasks.add(task);
            }
            return plan.tasks.isEmpty() ? null : plan;
        } catch (Exception e) {
            return null;
        }
    }

    static List<String> ids(Plan plan) {
        List<String> out = new ArrayList<>();
        for (Plan.Task t : plan.tasks) out.addAll(t.materialIds);
        return out;
    }
}
