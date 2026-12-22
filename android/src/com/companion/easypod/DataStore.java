package com.companion.easypod;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

public class DataStore {
    private static final String PREFS_NAME = "easypod_companion_prefs";
    private static final String KEY_LOGS = "logs_json";
    private static final String KEY_DOSE_MG = "daily_dose_mg";
    private static final String KEY_CARTRIDGE_MG = "cartridge_size_mg";
    private static final String KEY_CARTRIDGE_START_MS = "cartridge_start_ms";
    private static final String KEY_CARTRIDGE_USED_MG = "cartridge_used_mg";
    private static final String KEY_ROOM_TEMP_DAYS = "room_temp_days";
    private static final String KEY_REMINDER_ENABLED = "reminder_enabled";
    private static final String KEY_REMINDER_HOUR = "reminder_hour";
    private static final String KEY_REMINDER_MIN = "reminder_min";
    private static final String KEY_NEEDLES = "supply_needles";
    private static final String KEY_SWABS = "supply_swabs";
    private static final String KEY_SPARE_CARTS = "supply_spare_carts";

    private final SharedPreferences prefs;

    public DataStore(Context context) {
        this.prefs = context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.contains(KEY_CARTRIDGE_START_MS)) {
            prefs.edit().putLong(KEY_CARTRIDGE_START_MS, System.currentTimeMillis()).apply();
        }
    }

    public List<InjectionLog> getLogs() {
        List<InjectionLog> list = new ArrayList<>();
        String raw = prefs.getString(KEY_LOGS, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                list.add(InjectionLog.fromJson(arr.getJSONObject(i)));
            }
        } catch (JSONException ignored) {
        }
        Collections.sort(list, new Comparator<InjectionLog>() {
            @Override
            public int compare(InjectionLog a, InjectionLog b) {
                return Long.compare(b.timestampMs, a.timestampMs);
            }
        });
        return list;
    }

    private void saveLogs(List<InjectionLog> logs) {
        JSONArray arr = new JSONArray();
        for (InjectionLog log : logs) {
            try {
                arr.put(log.toJson());
            } catch (JSONException ignored) {
            }
        }
        prefs.edit().putString(KEY_LOGS, arr.toString()).apply();
    }

    public InjectionLog addLog(double doseMg, InjectionSite site, boolean newNeedle, int comfort, String note) {
        return addLogAt(System.currentTimeMillis(), doseMg, site, newNeedle, comfort, note);
    }

    public InjectionLog addLogAt(long timestampMs, double doseMg, InjectionSite site,
                                 boolean newNeedle, int comfort, String note) {
        InjectionLog log = new InjectionLog(
                UUID.randomUUID().toString(),
                timestampMs,
                doseMg,
                site.id,
                newNeedle,
                comfort,
                note
        );
        List<InjectionLog> logs = getLogs();
        logs.add(0, log);
        saveLogs(logs);

        if (timestampMs >= getCartridgeStartMs()) {
            double used = getCartridgeUsedMg() + doseMg;
            prefs.edit().putFloat(KEY_CARTRIDGE_USED_MG, (float) used).apply();
        }
        if (newNeedle && getNeedlesCount() > 0) setNeedlesCount(getNeedlesCount() - 1);
        if (getSwabsCount() > 0) setSwabsCount(getSwabsCount() - 1);
        return log;
    }

    public int getNeedlesCount() { return prefs.getInt(KEY_NEEDLES, 28); }
    public void setNeedlesCount(int v) { prefs.edit().putInt(KEY_NEEDLES, Math.max(0, v)).apply(); }
    public int getSwabsCount() { return prefs.getInt(KEY_SWABS, 30); }
    public void setSwabsCount(int v) { prefs.edit().putInt(KEY_SWABS, Math.max(0, v)).apply(); }
    public int getSpareCartridgesCount() { return prefs.getInt(KEY_SPARE_CARTS, 2); }
    public void setSpareCartridgesCount(int v) { prefs.edit().putInt(KEY_SPARE_CARTS, Math.max(0, v)).apply(); }

    public String getAverageComfort(List<InjectionLog> logs) {
        if (logs.isEmpty()) return "—";
        int sum = 0;
        for (InjectionLog l : logs) sum += l.comfort;
        return String.format(Locale.US, "%.1f/5", sum / (double) logs.size());
    }

    public void deleteLog(String id) {
        List<InjectionLog> logs = getLogs();
        InjectionLog removed = null;
        for (int i = 0; i < logs.size(); i++) {
            if (logs.get(i).id.equals(id)) {
                removed = logs.remove(i);
                break;
            }
        }
        if (removed != null) {
            saveLogs(logs);
            // If this injection belongs to the current cartridge window, credit it back
            if (removed.timestampMs >= getCartridgeStartMs()) {
                double newUsed = Math.max(0.0, getCartridgeUsedMg() - removed.doseMg);
                prefs.edit().putFloat(KEY_CARTRIDGE_USED_MG, (float) newUsed).apply();
            }
        }
    }

    public void clearAllLogs() {
        prefs.edit()
                .putString(KEY_LOGS, "[]")
                .putFloat(KEY_CARTRIDGE_USED_MG, 0f)
                .apply();
    }

    // Daily dose settings
    public double getDailyDoseMg() {
        return prefs.getFloat(KEY_DOSE_MG, 0.50f);
    }

    public void setDailyDoseMg(double doseMg) {
        prefs.edit().putFloat(KEY_DOSE_MG, (float) doseMg).apply();
    }

    // Cartridge settings
    public int getCartridgeSizeMg() {
        return prefs.getInt(KEY_CARTRIDGE_MG, 12);
    }

    public void setCartridgeSizeMg(int mg) {
        prefs.edit().putInt(KEY_CARTRIDGE_MG, mg).apply();
    }

    public long getCartridgeStartMs() {
        return prefs.getLong(KEY_CARTRIDGE_START_MS, System.currentTimeMillis());
    }

    public double getCartridgeUsedMg() {
        return prefs.getFloat(KEY_CARTRIDGE_USED_MG, 0f);
    }

    public double getCartridgeRemainingMg() {
        return Math.max(0.0, getCartridgeSizeMg() - getCartridgeUsedMg());
    }

    public int getCartridgeDaysInUse() {
        long diff = Math.max(0L, System.currentTimeMillis() - getCartridgeStartMs());
        return (int) (diff / (1000L * 60L * 60L * 24L));
    }

    public int getCartridgeDaysLeft() {
        return Math.max(0, 28 - getCartridgeDaysInUse());
    }

    public int getRoomTempDays() {
        return prefs.getInt(KEY_ROOM_TEMP_DAYS, 0);
    }

    public void setRoomTempDays(int days) {
        int clamped = Math.max(0, Math.min(7, days));
        prefs.edit().putInt(KEY_ROOM_TEMP_DAYS, clamped).apply();
    }

    public void startNewCartridge() {
        prefs.edit()
                .putLong(KEY_CARTRIDGE_START_MS, System.currentTimeMillis())
                .putFloat(KEY_CARTRIDGE_USED_MG, 0f)
                .putInt(KEY_ROOM_TEMP_DAYS, 0)
                .apply();
    }

    // Reminder settings
    public boolean isReminderEnabled() {
        return prefs.getBoolean(KEY_REMINDER_ENABLED, false);
    }

    public void setReminderEnabled(boolean enabled) {
        prefs.edit().putBoolean(KEY_REMINDER_ENABLED, enabled).apply();
    }

    public int getReminderHour() {
        return prefs.getInt(KEY_REMINDER_HOUR, 20);
    }

    public int getReminderMinute() {
        return prefs.getInt(KEY_REMINDER_MIN, 0);
    }

    public void setReminderTime(int hour, int minute) {
        prefs.edit()
                .putInt(KEY_REMINDER_HOUR, hour)
                .putInt(KEY_REMINDER_MIN, minute)
                .apply();
    }

    // Analytics & Site Rotation helpers
    public static String dayKey(long timestampMs) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(timestampMs);
        return String.format(Locale.US, "%04d-%02d-%02d",
                cal.get(Calendar.YEAR),
                cal.get(Calendar.MONTH) + 1,
                cal.get(Calendar.DAY_OF_MONTH));
    }

    public Set<String> getLoggedDayKeys(List<InjectionLog> logs) {
        Set<String> set = new HashSet<>();
        for (InjectionLog log : logs) {
            set.add(dayKey(log.timestampMs));
        }
        return set;
    }

    public boolean isLoggedToday(List<InjectionLog> logs) {
        return getLoggedDayKeys(logs).contains(dayKey(System.currentTimeMillis()));
    }

    public int getStreakDays(List<InjectionLog> logs) {
        Set<String> days = getLoggedDayKeys(logs);
        if (days.isEmpty()) return 0;

        Calendar cal = Calendar.getInstance();
        // Allow streak to remain alive if today isn't logged yet but yesterday was
        if (!days.contains(dayKey(cal.getTimeInMillis()))) {
            cal.add(Calendar.DAY_OF_YEAR, -1);
            if (!days.contains(dayKey(cal.getTimeInMillis()))) {
                return 0;
            }
        }
        int streak = 0;
        while (days.contains(dayKey(cal.getTimeInMillis()))) {
            streak++;
            cal.add(Calendar.DAY_OF_YEAR, -1);
        }
        return streak;
    }

    public int getLastNDaysLoggedCount(List<InjectionLog> logs, int n) {
        Set<String> days = getLoggedDayKeys(logs);
        Calendar cal = Calendar.getInstance();
        int count = 0;
        for (int i = 0; i < n; i++) {
            if (days.contains(dayKey(cal.getTimeInMillis()))) {
                count++;
            }
            cal.add(Calendar.DAY_OF_YEAR, -1);
        }
        return count;
    }

    public long getLastUsedTimestamp(List<InjectionLog> logs, InjectionSite site) {
        for (InjectionLog log : logs) {
            if (site.id.equals(log.siteId)) {
                return log.timestampMs;
            }
        }
        return -1L;
    }

    public int getSiteCount(List<InjectionLog> logs, InjectionSite site) {
        int c = 0;
        for (InjectionLog log : logs) {
            if (site.id.equals(log.siteId)) c++;
        }
        return c;
    }

    public int getDaysSinceLastUsed(List<InjectionLog> logs, InjectionSite site) {
        long last = getLastUsedTimestamp(logs, site);
        if (last < 0) return -1;
        long diff = Math.max(0L, System.currentTimeMillis() - last);
        return (int) (diff / (1000L * 60L * 60L * 24L));
    }

    public InjectionSite getSuggestedNextSite(List<InjectionLog> logs) {
        InjectionSite best = InjectionSite.LEFT_ABDOMEN;
        long oldest = Long.MAX_VALUE;
        for (InjectionSite site : InjectionSite.values()) {
            long last = getLastUsedTimestamp(logs, site);
            if (last < 0) {
                return site; // prioritize never-used sites in recommended order
            }
            if (last < oldest) {
                oldest = last;
                best = site;
            }
        }
        return best;
    }

    public String buildCsv(List<InjectionLog> logs) {
        SimpleDateFormat dateFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        SimpleDateFormat timeFmt = new SimpleDateFormat("HH:mm", Locale.US);
        StringBuilder sb = new StringBuilder();
        sb.append("Date,Time,Dose (mg),Injection Site,Comfort (1-5),New Needle,Notes\n");
        for (InjectionLog log : logs) {
            Date d = new Date(log.timestampMs);
            String safeNote = log.note.replace("\"", "\"\"").replace("\n", " ");
            sb.append(dateFmt.format(d)).append(",")
              .append(timeFmt.format(d)).append(",")
              .append(String.format(Locale.US, "%.2f", log.doseMg)).append(",")
              .append("\"").append(log.getSite().label).append("\",")
              .append(log.comfort).append(",")
              .append(log.newNeedle ? "Yes" : "No").append(",")
              .append("\"").append(safeNote).append("\"\n");
        }
        return sb.toString();
    }
}
