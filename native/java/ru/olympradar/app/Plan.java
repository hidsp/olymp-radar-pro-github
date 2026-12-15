package ru.olympradar.app;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** План подготовки: недели, фокус и материалы из базы — считается локально, без сети. */
final class Plan {

    static final class Task {
        int week;
        String title = "";
        String focus = "";
        final List<String> actions = new ArrayList<>();
        final List<String> materialIds = new ArrayList<>();
    }

    String subject = "math";
    String level = "basic";
    int weeks = 6;
    final List<Task> tasks = new ArrayList<>();

    private static final String[] LEVEL_ORDER = {"start", "basic", "advanced", "final", "international"};

    static Plan build(Catalog catalog, String subject, String level, int weeks) {
        Plan plan = new Plan();
        plan.subject = subject;
        plan.level = level;
        plan.weeks = Math.max(3, Math.min(12, weeks));

        List<Model> pool = new ArrayList<>();
        for (Model m : catalog.items) {
            if (subject.equals(m.subject)) pool.add(m);
        }
        Collections.sort(pool, new Comparator<Model>() {
            @Override
            public int compare(Model a, Model b) {
                return Integer.compare(distance(a.level, level), distance(b.level, level));
            }
        });

        String[][] phases = {
                {"Разбор теории", "Читаем теорию и разбираем базовые задачи"},
                {"Практика", "Решаем подборку задач по теме"},
                {"Проверка", "Пробный тур и разбор ошибок"},
                {"Слабые места", "Добиваем темы, где были ошибки"},
                {"Скорость", "Решаем на время, оформляем решения"},
                {"Финал", "Полный пробник и разбор"}
        };

        int cursor = 0;
        for (int week = 1; week <= plan.weeks; week++) {
            Task task = new Task();
            task.week = week;
            String[] phase = phases[(week - 1) % phases.length];
            task.title = "Неделя " + week + " · " + phase[0];
            task.focus = phase[1];

            for (int slot = 0; slot < 3; slot++) {
                if (cursor < pool.size()) {
                    Model material = pool.get(cursor++);
                    task.materialIds.add(material.id);
                    task.actions.add(material.title);
                } else {
                    task.actions.add(slot == 0
                            ? "Повторить конспект по предмету"
                            : "Разобрать 3 задачи прошлых лет");
                }
            }
            plan.tasks.add(task);
        }
        return plan;
    }

    private static int distance(String materialLevel, String target) {
        return Math.abs(indexOf(materialLevel) - indexOf(target));
    }

    private static int indexOf(String level) {
        for (int i = 0; i < LEVEL_ORDER.length; i++) {
            if (LEVEL_ORDER[i].equals(level)) return i;
        }
        return 1;
    }

    int doneCount(java.util.Set<String> done) {
        int count = 0;
        for (Task t : tasks) if (done.contains(key(t.week))) count++;
        return count;
    }

    String key(int week) {
        return subject + ":" + week;
    }
}
