package ru.olympradar.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Одна запись базы: олимпиада, курс, архив или тренажёр. */
final class Model {

    String id;
    String title;
    String org;
    String subject;
    String level;
    String desc;
    String url;
    String lang;
    String scope;
    String checkedAt;
    String status;
    String access;
    final List<String> formats = new ArrayList<>();
    final List<String> grades = new ArrayList<>();
    final List<String> tags = new ArrayList<>();
    int rating;
    boolean popular;
    boolean featured;

    static Model from(JSONObject o) {
        Model m = new Model();
        m.id = o.optString("id");
        m.title = o.optString("title");
        m.org = o.optString("org");
        m.subject = o.optString("subject");
        m.level = o.optString("level", "basic");
        m.desc = o.optString("desc");
        m.url = o.optString("url");
        m.lang = o.optString("lang", "ru");
        m.scope = o.optString("scope", "ru");
        m.checkedAt = o.optString("checkedAt");
        m.status = o.optString("status", "");
        m.access = o.optString("access", "free");
        m.rating = o.optInt("rating", 0);
        m.popular = o.optBoolean("popular", false);
        m.featured = o.optBoolean("featured", false);
        readList(o.optJSONArray("formats"), m.formats);
        readList(o.optJSONArray("grades"), m.grades);
        readList(o.optJSONArray("tags"), m.tags);
        return m;
    }

    private static void readList(JSONArray array, List<String> out) {
        if (array == null) return;
        for (int i = 0; i < array.length(); i++) {
            String value = array.optString(i, "");
            if (!value.isEmpty()) out.add(value);
        }
    }

    boolean isOlympiad() {
        return formats.contains("olympiads");
    }

    /** Строка «математика · олимпиада» для подзаголовков. */
    String subjectLabel() {
        return Subjects.label(subject);
    }
}
