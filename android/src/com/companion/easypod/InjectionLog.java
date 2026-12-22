package com.companion.easypod;

import org.json.JSONException;
import org.json.JSONObject;

public class InjectionLog {
    public final String id;
    public final long timestampMs;
    public final double doseMg;
    public final String siteId;
    public final boolean newNeedle;
    public final int comfort; // 1..5
    public final String note;

    public InjectionLog(String id, long timestampMs, double doseMg,
                        String siteId, boolean newNeedle, int comfort, String note) {
        this.id = id;
        this.timestampMs = timestampMs;
        this.doseMg = doseMg;
        this.siteId = siteId;
        this.newNeedle = newNeedle;
        this.comfort = Math.max(1, Math.min(5, comfort));
        this.note = note == null ? "" : note;
    }

    public InjectionSite getSite() {
        return InjectionSite.fromId(siteId);
    }

    public JSONObject toJson() throws JSONException {
        JSONObject obj = new JSONObject();
        obj.put("id", id);
        obj.put("ts", timestampMs);
        obj.put("dose", doseMg);
        obj.put("site", siteId);
        obj.put("needle", newNeedle);
        obj.put("comfort", comfort);
        obj.put("note", note);
        return obj;
    }

    public static InjectionLog fromJson(JSONObject obj) throws JSONException {
        return new InjectionLog(
                obj.getString("id"),
                obj.getLong("ts"),
                obj.getDouble("dose"),
                obj.getString("site"),
                obj.optBoolean("needle", true),
                obj.optInt("comfort", 5),
                obj.optString("note", "")
        );
    }
}
