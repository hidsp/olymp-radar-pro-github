package ru.olympradar.app;

import java.util.LinkedHashMap;
import java.util.Map;

/** Предметы, форматы и уровни: подписи на русском плюс свой цвет для каждого предмета. */
final class Subjects {

    static final class Meta {
        final String id;
        final String label;
        final int color;

        Meta(String id, String label, int color) {
            this.id = id;
            this.label = label;
            this.color = color;
        }
    }

    private static final Map<String, Meta> SUBJECTS = new LinkedHashMap<>();

    static {
        add("math", "Математика", 0xFF3B6BFF);
        add("physics", "Физика", 0xFFE0447D);
        add("informatics", "Информатика", 0xFF17A87C);
        add("economics", "Экономика", 0xFFDB861E);
        add("finance", "Финансы", 0xFFCC7430);
        add("chemistry", "Химия", 0xFF7A5AF8);
        add("biology", "Биология", 0xFF2FA36B);
        add("astronomy", "Астрономия", 0xFF4C7EF3);
        add("law", "Право", 0xFFD8603C);
        add("social", "Обществознание", 0xFF66901F);
        add("history", "История", 0xFFA9742A);
        add("literature", "Литература", 0xFFC94B92);
        add("russian", "Русский язык", 0xFF2E9E8C);
        add("english", "Английский язык", 0xFF2F8FD6);
        add("linguistics", "Лингвистика", 0xFF8B4FD9);
        add("geography", "География", 0xFF1F9E8F);
        add("robotics", "Робототехника", 0xFFB78512);
        add("ai", "Искусственный интеллект", 0xFF5661D6);
    }

    private static final Map<String, String> FORMATS = new LinkedHashMap<>();
    private static final Map<String, String> LEVELS = new LinkedHashMap<>();

    static {
        FORMATS.put("olympiads", "Олимпиады");
        FORMATS.put("courses", "Курсы");
        FORMATS.put("intensives", "Интенсивы");
        FORMATS.put("archives", "Архивы задач");
        FORMATS.put("open-archives", "Открытые архивы");
        FORMATS.put("trainers", "Тренажёры");
        FORMATS.put("circles", "Кружки");
        FORMATS.put("textbooks", "Учебники");
        FORMATS.put("solutions", "Разборы");
        FORMATS.put("notes", "Конспекты");
        FORMATS.put("mocks", "Пробники");

        LEVELS.put("start", "Старт");
        LEVELS.put("basic", "База");
        LEVELS.put("advanced", "Продвинутый");
        LEVELS.put("final", "Финал");
        LEVELS.put("international", "Международный");
    }

    private Subjects() {
    }

    private static void add(String id, String label, int color) {
        SUBJECTS.put(id, new Meta(id, label, color));
    }

    static Meta get(String id) {
        Meta meta = SUBJECTS.get(id);
        return meta != null ? meta : new Meta(id == null ? "" : id, "Другое", 0xFF57E6FF);
    }

    static String label(String id) {
        return get(id).label;
    }

    static int color(String id) {
        return get(id).color;
    }

    static String format(String id) {
        String label = FORMATS.get(id);
        return label != null ? label : id;
    }

    static String level(String id) {
        String label = LEVELS.get(id);
        return label != null ? label : id;
    }

    static Iterable<Meta> all() {
        return SUBJECTS.values();
    }
}
