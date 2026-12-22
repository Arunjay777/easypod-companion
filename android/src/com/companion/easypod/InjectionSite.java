package com.companion.easypod;

public enum InjectionSite {
    LEFT_ABDOMEN("left_abdomen", "Left Abdomen", "L. Abd", true, 0.59f, 0.44f,
            "Stay at least 2–3 cm away from the navel and shift slightly each visit."),
    RIGHT_ABDOMEN("right_abdomen", "Right Abdomen", "R. Abd", true, 0.41f, 0.44f,
            "Stay at least 2–3 cm away from the navel and shift slightly each visit."),
    LEFT_THIGH("left_thigh", "Left Thigh", "L. Thigh", true, 0.585f, 0.65f,
            "Use the middle outer third of the front thigh, away from the knee and hip."),
    RIGHT_THIGH("right_thigh", "Right Thigh", "R. Thigh", true, 0.415f, 0.65f,
            "Use the middle outer third of the front thigh, away from the knee and hip."),
    LEFT_ARM("left_arm", "Left Upper Arm", "L. Arm", true, 0.72f, 0.305f,
            "Use the outer fleshy area of the upper arm (a caregiver can assist)."),
    RIGHT_ARM("right_arm", "Right Upper Arm", "R. Arm", true, 0.28f, 0.305f,
            "Use the outer fleshy area of the upper arm (a caregiver can assist)."),
    LEFT_BUTTOCK("left_buttock", "Left Buttock", "L. Butt", false, 0.415f, 0.515f,
            "Use the upper outer quadrant of the buttock for comfortable subcutaneous delivery."),
    RIGHT_BUTTOCK("right_buttock", "Right Buttock", "R. Butt", false, 0.585f, 0.515f,
            "Use the upper outer quadrant of the buttock for comfortable subcutaneous delivery.");

    public final String id;
    public final String label;
    public final String shortLabel;
    public final boolean isFront;
    public final float normX;
    public final float normY;
    public final String tip;

    InjectionSite(String id, String label, String shortLabel, boolean isFront,
                  float normX, float normY, String tip) {
        this.id = id;
        this.label = label;
        this.shortLabel = shortLabel;
        this.isFront = isFront;
        this.normX = normX;
        this.normY = normY;
        this.tip = tip;
    }

    public static InjectionSite fromId(String id) {
        if (id == null) return LEFT_ABDOMEN;
        for (InjectionSite s : values()) {
            if (s.id.equals(id)) return s;
        }
        return LEFT_ABDOMEN;
    }
}
