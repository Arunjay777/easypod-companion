package com.companion.easypod;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

import java.util.Collections;
import java.util.List;

public class BodyMapView extends View {
    public interface OnSiteSelectedListener {
        void onSiteSelected(InjectionSite site);
    }

    private boolean showFront = true;
    private InjectionSite selectedSite = InjectionSite.LEFT_ABDOMEN;
    private InjectionSite recommendedSite = InjectionSite.LEFT_ABDOMEN;
    private List<InjectionLog> logs = Collections.emptyList();
    private DataStore dataStore;
    private OnSiteSelectedListener listener;

    private final Paint bodyFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint bodyStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint navelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint markerFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint markerRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint sideHintPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF tempRect = new RectF();

    public BodyMapView(Context context) {
        super(context);
        init();
    }

    public BodyMapView(Context context, AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public BodyMapView(Context context, AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        bodyFillPaint.setColor(Color.parseColor("#EBF2F5"));
        bodyFillPaint.setStyle(Paint.Style.FILL);

        bodyStrokePaint.setColor(Color.parseColor("#C2D3DC"));
        bodyStrokePaint.setStyle(Paint.Style.STROKE);
        bodyStrokePaint.setStrokeWidth(dp(1.8f));

        navelPaint.setColor(Color.parseColor("#9FB3C8"));
        navelPaint.setStyle(Paint.Style.STROKE);
        navelPaint.setStrokeWidth(dp(1.5f));

        markerRingPaint.setStyle(Paint.Style.STROKE);
        markerRingPaint.setStrokeWidth(dp(2.6f));

        labelPaint.setColor(Color.parseColor("#334E68"));
        labelPaint.setTextSize(dp(10.5f));
        labelPaint.setTextAlign(Paint.Align.CENTER);
        labelPaint.setFakeBoldText(true);

        sideHintPaint.setColor(Color.parseColor("#829AB1"));
        sideHintPaint.setTextSize(dp(10.5f));
        sideHintPaint.setFakeBoldText(true);
    }

    private float dp(float v) {
        return v * getResources().getDisplayMetrics().density;
    }

    public void setOnSiteSelectedListener(OnSiteSelectedListener listener) {
        this.listener = listener;
    }

    public void setShowFront(boolean front) {
        this.showFront = front;
        invalidate();
    }

    public boolean isShowingFront() {
        return showFront;
    }

    public void updateState(DataStore dataStore, List<InjectionLog> logs,
                            InjectionSite recommended, InjectionSite selected) {
        this.dataStore = dataStore;
        this.logs = logs;
        this.recommendedSite = recommended;
        this.selectedSite = selected;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float w = getWidth();
        float h = getHeight();
        if (w <= 0 || h <= 0) return;

        // Draw subtle Left/Right anatomical labels
        sideHintPaint.setTextAlign(Paint.Align.LEFT);
        canvas.drawText(showFront ? "R" : "L", dp(12), h * 0.44f, sideHintPaint);
        sideHintPaint.setTextAlign(Paint.Align.RIGHT);
        canvas.drawText(showFront ? "L" : "R", w - dp(12), h * 0.44f, sideHintPaint);

        // Centered square-ish drawing frame
        float mapH = h * 0.96f;
        float mapW = Math.min(w * 0.92f, mapH * 0.85f);
        float left = (w - mapW) / 2f;
        float top = (h - mapH) / 2f;

        drawSilhouette(canvas, left, top, mapW, mapH);

        // Draw sites belonging to the visible side
        for (InjectionSite site : InjectionSite.values()) {
            if (site.isFront != showFront) continue;

            float cx = left + site.normX * mapW;
            float cy = top + site.normY * mapH;

            int daysSince = dataStore != null ? dataStore.getDaysSinceLastUsed(logs, site) : -1;
            boolean isRec = site == recommendedSite;
            boolean isSel = site == selectedSite;

            int fillColor;
            int ringColor;
            if (isRec) {
                fillColor = Color.parseColor("#0A6C74");
                ringColor = Color.parseColor("#6CC5CC");
            } else if (daysSince >= 0 && daysSince < 3) {
                fillColor = Color.parseColor("#D97706");
                ringColor = Color.parseColor("#FCD34D");
            } else {
                fillColor = Color.parseColor("#18865A");
                ringColor = Color.parseColor("#86EFAC");
            }

            float radius = isSel ? dp(15.5f) : dp(12.5f);

            // Outer highlight halo for selected or recommended
            if (isSel || isRec) {
                markerRingPaint.setColor(isSel ? Color.parseColor("#102A43") : ringColor);
                markerRingPaint.setStrokeWidth(isSel ? dp(3f) : dp(2.5f));
                canvas.drawCircle(cx, cy, radius + dp(4.5f), markerRingPaint);
            }

            // Solid marker dot
            markerFillPaint.setColor(fillColor);
            canvas.drawCircle(cx, cy, radius, markerFillPaint);

            // White inner ring
            markerRingPaint.setColor(Color.WHITE);
            markerRingPaint.setStrokeWidth(dp(2f));
            canvas.drawCircle(cx, cy, radius, markerRingPaint);

            // Draw days badge inside marker ("★" for next, or days count)
            labelPaint.setColor(Color.WHITE);
            labelPaint.setTextSize(dp(10f));
            String centerText = isRec ? "★" : (daysSince < 0 ? "–" : daysSince + "d");
            float textY = cy - (labelPaint.descent() + labelPaint.ascent()) / 2f;
            canvas.drawText(centerText, cx, textY, labelPaint);

            // Short label below or beside marker
            labelPaint.setColor(isSel ? Color.parseColor("#0A6C74") : Color.parseColor("#334E68"));
            labelPaint.setTextSize(dp(9.5f));
            float ly = cy + radius + dp(13f);
            canvas.drawText(site.shortLabel, cx, ly, labelPaint);
        }
    }

    private void drawSilhouette(Canvas c, float l, float t, float w, float h) {
        float cx = l + w * 0.5f;

        // Head
        float headR = w * 0.088f;
        float headCy = t + h * 0.11f;
        c.drawCircle(cx, headCy, headR, bodyFillPaint);
        c.drawCircle(cx, headCy, headR, bodyStrokePaint);

        // Body contour path (neck, shoulders, arms, torso, hips, legs)
        Path body = new Path();
        // Left shoulder side (viewer left)
        body.moveTo(cx - w * 0.045f, headCy + headR - dp(2));
        body.lineTo(cx - w * 0.048f, t + h * 0.21f);
        body.quadTo(cx - w * 0.18f, t + h * 0.215f, cx - w * 0.23f, t + h * 0.26f);
        // Outer viewer-left arm
        body.lineTo(cx - w * 0.295f, t + h * 0.51f);
        body.quadTo(cx - w * 0.295f, t + h * 0.545f, cx - w * 0.255f, t + h * 0.545f);
        body.quadTo(cx - w * 0.228f, t + h * 0.54f, cx - w * 0.215f, t + h * 0.50f);
        body.lineTo(cx - w * 0.165f, t + h * 0.33f);
        // Torso viewer-left side
        body.lineTo(cx - w * 0.145f, t + h * 0.45f);
        body.quadTo(cx - w * 0.175f, t + h * 0.53f, cx - w * 0.16f, t + h * 0.60f);
        // Outer viewer-left leg
        body.lineTo(cx - w * 0.135f, t + h * 0.89f);
        body.quadTo(cx - w * 0.13f, t + h * 0.935f, cx - w * 0.088f, t + h * 0.935f);
        body.quadTo(cx - w * 0.052f, t + h * 0.935f, cx - w * 0.048f, t + h * 0.89f);
        // Inner leg gap
        body.lineTo(cx - w * 0.024f, t + h * 0.57f);
        body.quadTo(cx, t + h * 0.555f, cx + w * 0.024f, t + h * 0.57f);
        // Inner viewer-right leg
        body.lineTo(cx + w * 0.048f, t + h * 0.89f);
        body.quadTo(cx + w * 0.052f, t + h * 0.935f, cx + w * 0.088f, t + h * 0.935f);
        body.quadTo(cx + w * 0.13f, t + h * 0.935f, cx + w * 0.135f, t + h * 0.89f);
        // Outer viewer-right leg & hip
        body.lineTo(cx + w * 0.16f, t + h * 0.60f);
        body.quadTo(cx + w * 0.175f, t + h * 0.53f, cx + w * 0.145f, t + h * 0.45f);
        body.lineTo(cx + w * 0.165f, t + h * 0.33f);
        // Viewer-right arm
        body.lineTo(cx + w * 0.215f, t + h * 0.50f);
        body.quadTo(cx + w * 0.228f, t + h * 0.54f, cx + w * 0.255f, t + h * 0.545f);
        body.quadTo(cx + w * 0.295f, t + h * 0.545f, cx + w * 0.295f, t + h * 0.51f);
        body.lineTo(cx + w * 0.23f, t + h * 0.26f);
        body.quadTo(cx + w * 0.18f, t + h * 0.215f, cx + w * 0.048f, t + h * 0.21f);
        body.lineTo(cx + w * 0.045f, headCy + headR - dp(2));
        body.close();

        c.drawPath(body, bodyFillPaint);
        c.drawPath(body, bodyStrokePaint);

        if (showFront) {
            // Subtle dashed/circle navel marker so user sees the "avoid navel" zone
            c.drawCircle(cx, t + h * 0.44f, dp(4f), navelPaint);
            // Collarbone cue
            c.drawLine(cx - w * 0.09f, t + h * 0.245f, cx + w * 0.09f, t + h * 0.245f, navelPaint);
        } else {
            // Subtle spine & lower back / glute contour cues
            c.drawLine(cx, t + h * 0.23f, cx, t + h * 0.47f, navelPaint);
            tempRect.set(cx - w * 0.14f, t + h * 0.475f, cx + w * 0.14f, t + h * 0.56f);
            c.drawArc(tempRect, 180, 180, false, navelPaint);
        }
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        if (event.getAction() == MotionEvent.ACTION_UP) {
            float w = getWidth();
            float h = getHeight();
            float mapH = h * 0.96f;
            float mapW = Math.min(w * 0.92f, mapH * 0.85f);
            float left = (w - mapW) / 2f;
            float top = (h - mapH) / 2f;

            float tx = event.getX();
            float ty = event.getY();
            float hitRadius = dp(34f);

            InjectionSite best = null;
            float bestDist = hitRadius;
            for (InjectionSite site : InjectionSite.values()) {
                if (site.isFront != showFront) continue;
                float cx = left + site.normX * mapW;
                float cy = top + site.normY * mapH;
                float dist = (float) Math.hypot(tx - cx, ty - cy);
                if (dist < bestDist) {
                    bestDist = dist;
                    best = site;
                }
            }
            if (best != null) {
                selectedSite = best;
                invalidate();
                if (listener != null) {
                    listener.onSiteSelected(best);
                }
                performClick();
                return true;
            }
        }
        return true;
    }

    @Override
    public boolean performClick() {
        return super.performClick();
    }
}
