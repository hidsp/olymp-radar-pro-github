package ru.olympradar.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** База приложения: встроенный каталог плюс живой снимок, тем же составом, что на сайте. */
final class Catalog {

    final List<Model> items = new ArrayList<>();
    int liveCount;
    String checkedAt = "";
    int duplicates;

    private static final String[] MONTHS = {
            "января", "февраля", "марта", "апреля", "мая", "июня",
            "июля", "августа", "сентября", "октября", "ноября", "декабря"
    };

    private static final Pattern DEADLINE = Pattern.compile(
            "(?:до|по)\\s+(\\d{1,2})\\s+(" + join() + ")", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern RANGE = Pattern.compile(
            "(\\d{1,2})\\s*(?:-|–|—|и)\\s*(\\d{1,2})\\s+(" + join() + ")",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern INACTIVE = Pattern.compile(
            "не проводится|приостановлен|отмен|завершен|закончил", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern FUTURE = Pattern.compile(
            "начнется|начнётся|начинается|откроется|ожидается|опубликован|подведен|подведён",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern ONGOING = Pattern.compile(
            "регистрация открыта|при[её]м заявок открыт|ид[её]т отбор|сейчас ид[её]т",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private static String join() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < MONTHS.length; i++) {
            if (i > 0) sb.append('|');
            sb.append(MONTHS[i]);
        }
        return sb.toString();
    }

    static Catalog load(Context context) {
        Catalog catalog = new Catalog();
        String base = readAsset(context, "catalog.json");
        if (base != null) {
            try {
                JSONObject root = new JSONObject(base);
                JSONObject meta = root.optJSONObject("meta");
                if (meta != null) {
                    catalog.checkedAt = meta.optString("checkedAt", "");
                    catalog.duplicates = meta.optInt("duplicates", 0);
                }
                fill(root.optJSONArray("items"), catalog.items);
            } catch (Exception ignored) {
            }
        }
        String live = readAsset(context, "catalog-live.json");
        if (live != null) {
            try {
                JSONObject root = new JSONObject(live);
                JSONArray array = root.optJSONArray("items");
                List<Model> fresh = new ArrayList<>();
                fill(array, fresh);
                Set<String> known = new HashSet<>();
                for (Model m : catalog.items) known.add(key(m));
                for (Model m : fresh) {
                    if (known.add(key(m))) {
                        catalog.items.add(m);
                        catalog.liveCount++;
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return catalog;
    }

    private static String key(Model m) {
        String url = m.url == null ? "" : m.url.trim().toLowerCase(Locale.ROOT);
        return url.isEmpty() ? "id:" + m.id : url;
    }

    private static void fill(JSONArray array, List<Model> out) {
        if (array == null) return;
        for (int i = 0; i < array.length(); i++) {
            JSONObject obj = array.optJSONObject(i);
            if (obj == null) continue;
            Model m = Model.from(obj);
            if (m.title == null || m.title.isEmpty()) continue;
            out.add(m);
        }
    }

    private static String readAsset(Context context, String name) {
        try {
            InputStream in = context.getAssets().open(name);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            in.close();
            return new String(out.toByteArray(), "UTF-8");
        } catch (IOException e) {
            return null;
        }
    }

    // --- поиск и фильтры ----------------------------------------------------------------

    List<Model> query(String text, String subject, Set<String> formats, boolean onlySaved, Store store) {
        String[] tokens = text == null ? new String[0] : text.toLowerCase(Locale.ROOT).trim().split("\\s+");
        List<Model> result = new ArrayList<>();
        for (Model m : items) {
            if (subject != null && !subject.equals(m.subject)) continue;
            if (onlySaved && !store.isSaved(m.id)) continue;
            if (formats != null && !formats.isEmpty() && !shares(m.formats, formats)) continue;
            if (tokens.length == 0 || matches(m, tokens)) result.add(m);
        }
        result.sort(new java.util.Comparator<Model>() {
            @Override
            public int compare(Model a, Model b) {
                return score(b) - score(a);
            }
        });
        return result;
    }

    private static boolean shares(List<String> have, Set<String> want) {
        for (String f : have) if (want.contains(f)) return true;
        return false;
    }

    private static boolean matches(Model m, String[] tokens) {
        String haystack = (m.title + " " + m.org + " " + m.desc + " " + Subjects.label(m.subject)
                + " " + join(m.tags)).toLowerCase(Locale.ROOT);
        for (String token : tokens) {
            if (!haystack.contains(token)) return false;
        }
        return true;
    }

    private static String join(List<String> values) {
        StringBuilder sb = new StringBuilder();
        for (String v : values) sb.append(v).append(' ');
        return sb.toString();
    }

    private static int score(Model m) {
        int score = m.rating;
        if (m.featured) score += 40;
        if (m.popular) score += 20;
        if (m.isOlympiad()) score += 10;
        return score;
    }

    // --- олимпиады и сроки --------------------------------------------------------------

    boolean isActive(Model m, Date now) {
        if (!m.isOlympiad() || m.status == null || m.status.isEmpty()) return false;
        if (INACTIVE.matcher(m.status).find() || FUTURE.matcher(m.status).find()) return false;
        Date deadline = deadline(m, now);
        if (deadline != null) return deadline.getTime() >= now.getTime();
        return ONGOING.matcher(m.status).find();
    }

    Date deadline(Model m, Date now) {
        if (m.status == null || m.status.isEmpty()) return null;
        String status = m.status.toLowerCase(Locale.ROOT);
        int day = -1;
        int month = -1;

        Matcher range = RANGE.matcher(status);
        if (range.find()) {
            day = Integer.parseInt(range.group(2));
            month = monthIndex(range.group(3));
        } else {
            Matcher single = DEADLINE.matcher(status);
            if (single.find()) {
                day = Integer.parseInt(single.group(1));
                month = monthIndex(single.group(2));
            }
        }
        if (day < 1 || month < 0) return null;

        Calendar cal = Calendar.getInstance();
        cal.setTime(now);
        cal.set(Calendar.MONTH, month);
        cal.set(Calendar.DAY_OF_MONTH, day);
        cal.set(Calendar.HOUR_OF_DAY, 23);
        cal.set(Calendar.MINUTE, 59);
        cal.set(Calendar.SECOND, 59);
        if (cal.getTimeInMillis() < now.getTime() - 180L * 24 * 60 * 60 * 1000) {
            cal.add(Calendar.YEAR, 1);
        }
        return cal.getTime();
    }

    private static int monthIndex(String name) {
        for (int i = 0; i < MONTHS.length; i++) {
            if (MONTHS[i].equalsIgnoreCase(name)) return i;
        }
        return -1;
    }

    static int daysLeft(Date deadline, Date now) {
        if (deadline == null) return 0;
        long diff = deadline.getTime() - now.getTime();
        return (int) Math.ceil(diff / (24d * 60 * 60 * 1000));
    }

    List<Model> activeOlympiads(Date now) {
        List<Model> result = new ArrayList<>();
        for (Model m : items) if (isActive(m, now)) result.add(m);
        final Date moment = now;
        result.sort(new java.util.Comparator<Model>() {
            @Override
            public int compare(Model a, Model b) {
                Date da = deadline(a, moment);
                Date db = deadline(b, moment);
                if (da == null && db == null) return 0;
                if (da == null) return 1;
                if (db == null) return -1;
                return da.compareTo(db);
            }
        });
        return result;
    }

    int subjectCount() {
        Set<String> seen = new HashSet<>();
        for (Model m : items) seen.add(m.subject);
        return seen.size();
    }
}
