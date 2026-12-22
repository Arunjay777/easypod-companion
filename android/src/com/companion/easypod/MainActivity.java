package com.companion.easypod;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.BaseAdapter;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ProgressBar;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.TimePicker;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends Activity {
    private static final int TAB_TODAY = 0;
    private static final int TAB_SITES = 1;
    private static final int TAB_HISTORY = 2;
    private static final int TAB_SETTINGS = 3;
    private static final int REQ_NOTIF_PERM = 301;

    private DataStore store;
    private List<InjectionLog> currentLogs = new ArrayList<>();
    private int currentTab = TAB_TODAY;
    private InjectionSite selectedSite = InjectionSite.LEFT_ABDOMEN;

    // Header
    private TextView tvHeaderTitle, tvHeaderSubtitle, tvHeaderStreak;

    // Tab root views
    private View viewToday, viewSites, viewHistory, viewSettings;

    // Nav widgets
    private ImageView ivNavToday, ivNavSites, ivNavHistory, ivNavSettings;
    private TextView tvNavToday, tvNavSites, tvNavHistory, tvNavSettings;

    // Today tab widgets
    private TextView tvTodayDate, tvTodayStatusBadge, tvTodayDoseValue, tvTodaySubtitle;
    private TextView tvBtnLogLabel, tvSuggestedSiteName, tvSuggestedSiteMeta;
    private TextView tvCartridgeTypePill, tvCartridgeRemaining, tvCartridgeDosesLeft, tvCartridgeShelfLife;
    private ProgressBar pbCartridge;
    private LinearLayout llSevenDays;
    private TextView tvWeekAdherence, tvTodayReminderText;

    // Sites tab widgets
    private TextView btnSideFront, btnSideBack;
    private BodyMapView bodyMapView;
    private TextView tvSelectedSiteTitle, tvSelectedSiteBadge, tvSelectedSiteStats, tvSelectedSiteTip;
    private LinearLayout llSitesList;

    // History tab widgets
    private TextView tvHistTotal, tvHistAdherence30, tvHistStreak;
    private LinearLayout llHistoryEmpty;
    private ListView lvHistory;
    private HistoryAdapter historyAdapter;

    // Settings tab widgets
    private TextView tvSettingDose, tvSettingCartridge, tvSettingRoomTemp, tvSettingReminderTime;
    private Switch switchReminder;
    private boolean ignoreSwitchChange = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        store = new DataStore(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) ReminderReceiver.ensureChannel(nm);
        }

        bindViews();
        setupListeners();
        currentLogs = store.getLogs();
        selectedSite = store.getSuggestedNextSite(currentLogs);
        switchTab(TAB_TODAY);
        refreshAll();
    }

    private void bindViews() {
        tvHeaderTitle = findViewById(R.id.tvHeaderTitle);
        tvHeaderSubtitle = findViewById(R.id.tvHeaderSubtitle);
        tvHeaderStreak = findViewById(R.id.tvHeaderStreak);

        viewToday = findViewById(R.id.viewToday);
        viewSites = findViewById(R.id.viewSites);
        viewHistory = findViewById(R.id.viewHistory);
        viewSettings = findViewById(R.id.viewSettings);

        ivNavToday = findViewById(R.id.ivNavToday);
        ivNavSites = findViewById(R.id.ivNavSites);
        ivNavHistory = findViewById(R.id.ivNavHistory);
        ivNavSettings = findViewById(R.id.ivNavSettings);
        tvNavToday = findViewById(R.id.tvNavToday);
        tvNavSites = findViewById(R.id.tvNavSites);
        tvNavHistory = findViewById(R.id.tvNavHistory);
        tvNavSettings = findViewById(R.id.tvNavSettings);

        // Today
        tvTodayDate = findViewById(R.id.tvTodayDate);
        tvTodayStatusBadge = findViewById(R.id.tvTodayStatusBadge);
        tvTodayDoseValue = findViewById(R.id.tvTodayDoseValue);
        tvTodaySubtitle = findViewById(R.id.tvTodaySubtitle);
        tvBtnLogLabel = findViewById(R.id.tvBtnLogLabel);
        tvSuggestedSiteName = findViewById(R.id.tvSuggestedSiteName);
        tvSuggestedSiteMeta = findViewById(R.id.tvSuggestedSiteMeta);
        tvCartridgeTypePill = findViewById(R.id.tvCartridgeTypePill);
        tvCartridgeRemaining = findViewById(R.id.tvCartridgeRemaining);
        tvCartridgeDosesLeft = findViewById(R.id.tvCartridgeDosesLeft);
        tvCartridgeShelfLife = findViewById(R.id.tvCartridgeShelfLife);
        pbCartridge = findViewById(R.id.pbCartridge);
        llSevenDays = findViewById(R.id.llSevenDays);
        tvWeekAdherence = findViewById(R.id.tvWeekAdherence);
        tvTodayReminderText = findViewById(R.id.tvTodayReminderText);

        // Sites
        btnSideFront = findViewById(R.id.btnSideFront);
        btnSideBack = findViewById(R.id.btnSideBack);
        bodyMapView = findViewById(R.id.bodyMapView);
        tvSelectedSiteTitle = findViewById(R.id.tvSelectedSiteTitle);
        tvSelectedSiteBadge = findViewById(R.id.tvSelectedSiteBadge);
        tvSelectedSiteStats = findViewById(R.id.tvSelectedSiteStats);
        tvSelectedSiteTip = findViewById(R.id.tvSelectedSiteTip);
        llSitesList = findViewById(R.id.llSitesList);

        // History
        tvHistTotal = findViewById(R.id.tvHistTotal);
        tvHistAdherence30 = findViewById(R.id.tvHistAdherence30);
        tvHistStreak = findViewById(R.id.tvHistStreak);
        llHistoryEmpty = findViewById(R.id.llHistoryEmpty);
        lvHistory = findViewById(R.id.lvHistory);
        historyAdapter = new HistoryAdapter();
        lvHistory.setAdapter(historyAdapter);

        // Settings
        tvSettingDose = findViewById(R.id.tvSettingDose);
        tvSettingCartridge = findViewById(R.id.tvSettingCartridge);
        tvSettingRoomTemp = findViewById(R.id.tvSettingRoomTemp);
        tvSettingReminderTime = findViewById(R.id.tvSettingReminderTime);
        switchReminder = findViewById(R.id.switchReminder);
    }

    private void setupListeners() {
        findViewById(R.id.navToday).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { switchTab(TAB_TODAY); }
        });
        findViewById(R.id.navSites).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { switchTab(TAB_SITES); }
        });
        findViewById(R.id.navHistory).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { switchTab(TAB_HISTORY); }
        });
        findViewById(R.id.navSettings).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { switchTab(TAB_SETTINGS); }
        });

        // Today actions
        findViewById(R.id.btnLogInjection).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                showLogDialog(store.getSuggestedNextSite(currentLogs), true);
            }
        });
        findViewById(R.id.btnOpenChecklist).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showChecklistDialog(); }
        });
        findViewById(R.id.cardNextSite).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                selectedSite = store.getSuggestedNextSite(currentLogs);
                bodyMapView.setShowFront(selectedSite.isFront);
                switchTab(TAB_SITES);
                refreshSitesTab();
            }
        });
        findViewById(R.id.btnReplaceCartridge).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { confirmNewCartridge(); }
        });
        findViewById(R.id.cardTodayReminder).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { switchTab(TAB_SETTINGS); }
        });

        // Sites actions
        btnSideFront.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                bodyMapView.setShowFront(true);
                if (!selectedSite.isFront) {
                    selectedSite = InjectionSite.LEFT_ABDOMEN;
                }
                refreshSitesTab();
            }
        });
        btnSideBack.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                bodyMapView.setShowFront(false);
                if (selectedSite.isFront) {
                    selectedSite = InjectionSite.LEFT_BUTTOCK;
                }
                refreshSitesTab();
            }
        });
        bodyMapView.setOnSiteSelectedListener(new BodyMapView.OnSiteSelectedListener() {
            @Override public void onSiteSelected(InjectionSite site) {
                selectedSite = site;
                refreshSitesTab();
            }
        });
        findViewById(R.id.btnUseSelectedSite).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showLogDialog(selectedSite, true); }
        });

        // History actions
        findViewById(R.id.btnExportCsv).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { exportCsv(); }
        });
        lvHistory.setOnItemClickListener(new AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(AdapterView<?> parent, View view, int position, long id) {
                if (position >= 0 && position < currentLogs.size()) {
                    showLogDetailsDialog(currentLogs.get(position));
                }
            }
        });

        // Settings actions
        findViewById(R.id.rowSettingDose).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showEditDoseDialog(); }
        });
        findViewById(R.id.rowSettingCartridge).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showPickCartridgeDialog(); }
        });
        findViewById(R.id.btnRoomTempMinus).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                store.setRoomTempDays(store.getRoomTempDays() - 1);
                refreshAll();
            }
        });
        findViewById(R.id.btnRoomTempPlus).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                int next = store.getRoomTempDays() + 1;
                store.setRoomTempDays(next);
                if (next >= 7) {
                    Toast.makeText(MainActivity.this,
                            "Max 7 cumulative room-temp days reached. Consult label/pharmacist.",
                            Toast.LENGTH_LONG).show();
                }
                refreshAll();
            }
        });
        findViewById(R.id.rowStartNewCartridge).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { confirmNewCartridge(); }
        });
        switchReminder.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                if (ignoreSwitchChange) return;
                if (isChecked) {
                    if (Build.VERSION.SDK_INT >= 33 &&
                            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF_PERM);
                    }
                    store.setReminderEnabled(true);
                    ReminderScheduler.scheduleDaily(MainActivity.this, store.getReminderHour(), store.getReminderMinute());
                    Toast.makeText(MainActivity.this,
                            "Daily reminder set for " + formatTime(store.getReminderHour(), store.getReminderMinute()),
                            Toast.LENGTH_SHORT).show();
                } else {
                    store.setReminderEnabled(false);
                    ReminderScheduler.cancel(MainActivity.this);
                    Toast.makeText(MainActivity.this, "Daily reminder turned off", Toast.LENGTH_SHORT).show();
                }
                refreshTodayTab();
            }
        });
        findViewById(R.id.rowReminderTime).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showTimePicker(); }
        });
        findViewById(R.id.rowMedicalDisclaimer).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("About Easypod Companion")
                        .setMessage(getString(R.string.disclaimer_full))
                        .setPositiveButton("OK", null)
                        .show();
            }
        });
        findViewById(R.id.rowClearData).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Clear All History?")
                        .setMessage("This will permanently delete all logged injections from this device.")
                        .setNegativeButton("Cancel", null)
                        .setPositiveButton("Delete All", new DialogInterface.OnClickListener() {
                            @Override public void onClick(DialogInterface dialog, int which) {
                                store.clearAllLogs();
                                refreshAll();
                                Toast.makeText(MainActivity.this, "All logs cleared", Toast.LENGTH_SHORT).show();
                            }
                        }).show();
            }
        });
    }

    private void switchTab(int tab) {
        currentTab = tab;
        viewToday.setVisibility(tab == TAB_TODAY ? View.VISIBLE : View.GONE);
        viewSites.setVisibility(tab == TAB_SITES ? View.VISIBLE : View.GONE);
        viewHistory.setVisibility(tab == TAB_HISTORY ? View.VISIBLE : View.GONE);
        viewSettings.setVisibility(tab == TAB_SETTINGS ? View.VISIBLE : View.GONE);

        int active = getColor(R.color.nav_active);
        int inactive = getColor(R.color.nav_inactive);

        setNavStyle(ivNavToday, tvNavToday, tab == TAB_TODAY, active, inactive);
        setNavStyle(ivNavSites, tvNavSites, tab == TAB_SITES, active, inactive);
        setNavStyle(ivNavHistory, tvNavHistory, tab == TAB_HISTORY, active, inactive);
        setNavStyle(ivNavSettings, tvNavSettings, tab == TAB_SETTINGS, active, inactive);

        if (tab == TAB_TODAY) {
            tvHeaderTitle.setText("Easypod Companion");
            tvHeaderSubtitle.setText("Daily injection tracker");
        } else if (tab == TAB_SITES) {
            tvHeaderTitle.setText("Injection Sites");
            tvHeaderSubtitle.setText("Tap a zone to inspect & rotate");
        } else if (tab == TAB_HISTORY) {
            tvHeaderTitle.setText("Injection History");
            tvHeaderSubtitle.setText("Adherence & exportable log");
        } else {
            tvHeaderTitle.setText("Settings");
            tvHeaderSubtitle.setText("Dose, cartridge & reminders");
        }
    }

    private void setNavStyle(ImageView iv, TextView tv, boolean active, int activeColor, int inactiveColor) {
        int c = active ? activeColor : inactiveColor;
        iv.setColorFilter(c);
        tv.setTextColor(c);
        tv.setTypeface(null, active ? Typeface.BOLD : Typeface.NORMAL);
    }

    private void refreshAll() {
        currentLogs = store.getLogs();
        int streak = store.getStreakDays(currentLogs);
        tvHeaderStreak.setText(streak + "d streak");

        refreshTodayTab();
        refreshSitesTab();
        refreshHistoryTab();
        refreshSettingsTab();
    }

    private void refreshTodayTab() {
        SimpleDateFormat dateFmt = new SimpleDateFormat("EEEE, d MMM", Locale.US);
        tvTodayDate.setText(dateFmt.format(new Date()).toUpperCase(Locale.US));
        tvTodayDoseValue.setText(String.format(Locale.US, "%.2f", store.getDailyDoseMg()));

        boolean doneToday = store.isLoggedToday(currentLogs);
        if (doneToday) {
            tvTodayStatusBadge.setText("LOGGED TODAY");
            tvTodayStatusBadge.setBackgroundResource(R.drawable.bg_pill_green);
            tvTodayStatusBadge.setTextColor(getColor(R.color.success));
            tvTodaySubtitle.setText("Great job! Today's dose is recorded.");
            tvBtnLogLabel.setText("Log Extra Dose");
        } else {
            tvTodayStatusBadge.setText("DUE TODAY");
            tvTodayStatusBadge.setBackgroundResource(R.drawable.bg_pill_amber);
            tvTodayStatusBadge.setTextColor(getColor(R.color.warning));
            tvTodaySubtitle.setText("Configured dose · Log after using your Easypod™");
            tvBtnLogLabel.setText("Log Injection");
        }

        InjectionSite suggested = store.getSuggestedNextSite(currentLogs);
        tvSuggestedSiteName.setText(suggested.label);
        int daysSince = store.getDaysSinceLastUsed(currentLogs, suggested);
        String meta = daysSince < 0
                ? "Never used yet · Tap to view body map"
                : "Last used " + formatDaysAgo(daysSince) + " · Tap to view map";
        tvSuggestedSiteMeta.setText(meta);

        // Cartridge status
        int sizeMg = store.getCartridgeSizeMg();
        double remMg = store.getCartridgeRemainingMg();
        double doseMg = store.getDailyDoseMg();
        int dosesLeft = doseMg > 0 ? (int) Math.floor((remMg + 1e-6) / doseMg) : 0;
        int pct = sizeMg > 0 ? (int) Math.round((remMg / sizeMg) * 100.0) : 0;
        int daysLeft = store.getCartridgeDaysLeft();
        int roomDays = store.getRoomTempDays();

        tvCartridgeTypePill.setText(sizeMg + " mg");
        tvCartridgeRemaining.setText(String.format(Locale.US, "%.2f mg left", remMg));
        tvCartridgeDosesLeft.setText("~" + dosesLeft + " doses");
        pbCartridge.setProgress(Math.max(0, Math.min(100, pct)));

        String shelfText = daysLeft + " days left in-use · Room temp: " + roomDays + "/7d";
        tvCartridgeShelfLife.setText(shelfText);
        if (daysLeft <= 3 || roomDays >= 6 || remMg < doseMg) {
            tvCartridgeShelfLife.setTextColor(getColor(R.color.warning));
        } else {
            tvCartridgeShelfLife.setTextColor(getColor(R.color.ink_secondary));
        }

        // 7-day adherence strip
        Set<String> loggedDays = store.getLoggedDayKeys(currentLogs);
        llSevenDays.removeAllViews();
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, -6);
        SimpleDateFormat dayLetterFmt = new SimpleDateFormat("EEEEE", Locale.US);
        int weekCount = 0;

        for (int i = 0; i < 7; i++) {
            String key = DataStore.dayKey(cal.getTimeInMillis());
            boolean logged = loggedDays.contains(key);
            boolean isToday = (i == 6);
            if (logged) weekCount++;

            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            col.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams colParams = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            col.setLayoutParams(colParams);

            TextView badge = new TextView(this);
            int sz = dp(34);
            LinearLayout.LayoutParams badgeParams = new LinearLayout.LayoutParams(sz, sz);
            badge.setLayoutParams(badgeParams);
            badge.setGravity(Gravity.CENTER);
            badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            badge.setTypeface(null, Typeface.BOLD);

            if (logged) {
                badge.setBackgroundResource(R.drawable.bg_day_done);
                badge.setText("✓");
                badge.setTextColor(Color.WHITE);
            } else if (isToday) {
                badge.setBackgroundResource(R.drawable.bg_day_today);
                badge.setText(String.valueOf(cal.get(Calendar.DAY_OF_MONTH)));
                badge.setTextColor(getColor(R.color.primary));
            } else {
                badge.setBackgroundResource(R.drawable.bg_day_empty);
                badge.setText(String.valueOf(cal.get(Calendar.DAY_OF_MONTH)));
                badge.setTextColor(getColor(R.color.ink_muted));
            }

            TextView lbl = new TextView(this);
            lbl.setText(dayLetterFmt.format(cal.getTime()));
            lbl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            lbl.setTextColor(isToday
                    ? getColor(R.color.primary)
                    : getColor(R.color.ink_muted));
            lbl.setTypeface(null, isToday ? Typeface.BOLD : Typeface.NORMAL);
            LinearLayout.LayoutParams lblParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lblParams.topMargin = dp(5);
            lbl.setLayoutParams(lblParams);

            col.addView(badge);
            col.addView(lbl);
            llSevenDays.addView(col);

            cal.add(Calendar.DAY_OF_YEAR, 1);
        }
        tvWeekAdherence.setText(weekCount + " / 7 logged");

        if (store.isReminderEnabled()) {
            tvTodayReminderText.setText("Reminder " +
                    formatTime(store.getReminderHour(), store.getReminderMinute()) +
                    " · Needles: " + store.getNeedlesCount() + " · Swabs: " + store.getSwabsCount());
        } else {
            tvTodayReminderText.setText("Reminder off · Needles: " + store.getNeedlesCount() +
                    " · Swabs: " + store.getSwabsCount());
        }
    }

    private void refreshSitesTab() {
        boolean front = bodyMapView.isShowingFront();
        if (front) {
            btnSideFront.setBackgroundResource(R.drawable.bg_btn_white);
            btnSideFront.setTextColor(getColor(R.color.primary));
            btnSideBack.setBackground(null);
            btnSideBack.setTextColor(getColor(R.color.ink_secondary));
        } else {
            btnSideBack.setBackgroundResource(R.drawable.bg_btn_white);
            btnSideBack.setTextColor(getColor(R.color.primary));
            btnSideFront.setBackground(null);
            btnSideFront.setTextColor(getColor(R.color.ink_secondary));
        }

        InjectionSite recommended = store.getSuggestedNextSite(currentLogs);
        bodyMapView.updateState(store, currentLogs, recommended, selectedSite);

        int daysSince = store.getDaysSinceLastUsed(currentLogs, selectedSite);
        int count = store.getSiteCount(currentLogs, selectedSite);

        tvSelectedSiteTitle.setText(selectedSite.label);
        tvSelectedSiteTip.setText("Tip: " + selectedSite.tip);
        tvSelectedSiteStats.setText("Last used: " + (daysSince < 0 ? "Never" : formatDaysAgo(daysSince))
                + " · Total injections: " + count);

        if (selectedSite == recommended) {
            tvSelectedSiteBadge.setText("RECOMMENDED");
            tvSelectedSiteBadge.setBackgroundResource(R.drawable.bg_pill_teal);
            tvSelectedSiteBadge.setTextColor(getColor(R.color.primary));
        } else if (daysSince >= 0 && daysSince < 3) {
            tvSelectedSiteBadge.setText("RECENT");
            tvSelectedSiteBadge.setBackgroundResource(R.drawable.bg_pill_amber);
            tvSelectedSiteBadge.setTextColor(getColor(R.color.warning));
        } else {
            tvSelectedSiteBadge.setText("READY");
            tvSelectedSiteBadge.setBackgroundResource(R.drawable.bg_pill_green);
            tvSelectedSiteBadge.setTextColor(getColor(R.color.success));
        }

        // Build compact list of all 8 sites
        llSitesList.removeAllViews();
        for (final InjectionSite site : InjectionSite.values()) {
            int d = store.getDaysSinceLastUsed(currentLogs, site);
            int c = store.getSiteCount(currentLogs, site);

            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setBackgroundResource(R.drawable.bg_card);
            row.setPadding(dp(14), dp(12), dp(14), dp(12));
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rp.bottomMargin = dp(8);
            row.setLayoutParams(rp);

            LinearLayout left = new LinearLayout(this);
            left.setOrientation(LinearLayout.VERTICAL);
            left.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            TextView name = new TextView(this);
            name.setText(site.label + (site.isFront ? "" : " (Back)"));
            name.setTextColor(getColor(R.color.ink_primary));
            name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            name.setTypeface(null, Typeface.BOLD);

            TextView sub = new TextView(this);
            sub.setText("Used " + c + "× · Last: " + (d < 0 ? "Never" : formatDaysAgo(d)));
            sub.setTextColor(getColor(R.color.ink_muted));
            sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);

            left.addView(name);
            left.addView(sub);

            TextView badge = new TextView(this);
            badge.setPadding(dp(9), dp(4), dp(9), dp(4));
            badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            badge.setTypeface(null, Typeface.BOLD);
            if (site == recommended) {
                badge.setText("Next");
                badge.setBackgroundResource(R.drawable.bg_pill_teal);
                badge.setTextColor(getColor(R.color.primary));
            } else if (d >= 0 && d < 3) {
                badge.setText("Rest");
                badge.setBackgroundResource(R.drawable.bg_pill_amber);
                badge.setTextColor(getColor(R.color.warning));
            } else {
                badge.setText("Ready");
                badge.setBackgroundResource(R.drawable.bg_pill_green);
                badge.setTextColor(getColor(R.color.success));
            }

            row.addView(left);
            row.addView(badge);
            row.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    selectedSite = site;
                    bodyMapView.setShowFront(site.isFront);
                    refreshSitesTab();
                }
            });
            llSitesList.addView(row);
        }
    }

    private void refreshHistoryTab() {
        tvHistTotal.setText(String.valueOf(currentLogs.size()));
        int days30 = store.getLastNDaysLoggedCount(currentLogs, 30);
        int pct30 = (int) Math.round((days30 / 30.0) * 100.0);
        tvHistAdherence30.setText(pct30 + "%");
        tvHistStreak.setText(store.getStreakDays(currentLogs) + "d");

        if (currentLogs.isEmpty()) {
            llHistoryEmpty.setVisibility(View.VISIBLE);
            lvHistory.setVisibility(View.GONE);
        } else {
            llHistoryEmpty.setVisibility(View.GONE);
            lvHistory.setVisibility(View.VISIBLE);
        }
        historyAdapter.notifyDataSetChanged();
    }

    private void refreshSettingsTab() {
        tvSettingDose.setText(String.format(Locale.US, "%.2f mg", store.getDailyDoseMg()));
        tvSettingCartridge.setText(store.getCartridgeSizeMg() + " mg");
        tvSettingRoomTemp.setText(store.getRoomTempDays() + "/7");
        tvSettingReminderTime.setText(formatTime(store.getReminderHour(), store.getReminderMinute()));

        ignoreSwitchChange = true;
        switchReminder.setChecked(store.isReminderEnabled());
        ignoreSwitchChange = false;
    }

    // Dialogs
    private void showLogDialog(InjectionSite defaultSite, boolean defaultNewNeedle) {
        View view = LayoutInflater.from(this).inflate(R.layout.dialog_log_injection, null);
        final Spinner spinnerSite = view.findViewById(R.id.spinnerSite);
        final Spinner spinnerComfort = view.findViewById(R.id.spinnerComfort);
        final EditText etDose = view.findViewById(R.id.etDose);
        final CheckBox cbNewNeedle = view.findViewById(R.id.cbNewNeedle);
        final EditText etNote = view.findViewById(R.id.etNote);

        final InjectionSite[] sites = InjectionSite.values();
        String[] labels = new String[sites.length];
        int selectedIdx = 0;
        for (int i = 0; i < sites.length; i++) {
            labels[i] = sites[i].label;
            if (sites[i] == defaultSite) selectedIdx = i;
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_dropdown_item, labels);
        spinnerSite.setAdapter(adapter);
        spinnerSite.setSelection(selectedIdx);

        String[] comfortLabels = new String[]{
                "5 / 5 — Painless",
                "4 / 5 — Very mild",
                "3 / 5 — Moderate",
                "2 / 5 — Uncomfortable",
                "1 / 5 — Painful"
        };
        ArrayAdapter<String> cAdapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_dropdown_item, comfortLabels);
        spinnerComfort.setAdapter(cAdapter);
        spinnerComfort.setSelection(0);

        etDose.setText(String.format(Locale.US, "%.2f", store.getDailyDoseMg()));
        cbNewNeedle.setChecked(defaultNewNeedle);

        new AlertDialog.Builder(this)
                .setTitle("Log Injection")
                .setView(view)
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Save Log", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        double dose = store.getDailyDoseMg();
                        try {
                            String raw = etDose.getText().toString().trim();
                            if (!raw.isEmpty()) dose = Double.parseDouble(raw);
                        } catch (NumberFormatException ignored) {
                        }
                        if (dose <= 0 || dose > 20) {
                            Toast.makeText(MainActivity.this, "Please enter a valid dose (0.01–20 mg)",
                                    Toast.LENGTH_SHORT).show();
                            return;
                        }
                        InjectionSite site = sites[spinnerSite.getSelectedItemPosition()];
                        int comfort = 5 - spinnerComfort.getSelectedItemPosition();
                        boolean needle = cbNewNeedle.isChecked();
                        String note = etNote.getText().toString().trim();
                        store.addLog(dose, site, needle, comfort, note);
                        selectedSite = store.getSuggestedNextSite(store.getLogs());
                        refreshAll();
                        Toast.makeText(MainActivity.this,
                                "Logged " + String.format(Locale.US, "%.2f mg", dose) + " · " + site.label,
                                Toast.LENGTH_SHORT).show();
                    }
                })
                .show();
    }

    private void showChecklistDialog() {
        View view = LayoutInflater.from(this).inflate(R.layout.dialog_checklist, null);
        final TextView tvProg = view.findViewById(R.id.tvChecklistProgress);
        final CheckBox[] boxes = new CheckBox[]{
                view.findViewById(R.id.chkStep1),
                view.findViewById(R.id.chkStep2),
                view.findViewById(R.id.chkStep3),
                view.findViewById(R.id.chkStep4),
                view.findViewById(R.id.chkStep5)
        };
        CompoundButton.OnCheckedChangeListener updater = new CompoundButton.OnCheckedChangeListener() {
            @Override public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                int done = 0;
                for (CheckBox cb : boxes) if (cb.isChecked()) done++;
                tvProg.setText(done + " of 5 steps checked");
                if (done == 5) {
                    tvProg.setBackgroundResource(R.drawable.bg_pill_green);
                    tvProg.setTextColor(getColor(R.color.success));
                } else {
                    tvProg.setBackgroundResource(R.drawable.bg_pill_teal);
                    tvProg.setTextColor(getColor(R.color.primary));
                }
            }
        };
        for (CheckBox cb : boxes) cb.setOnCheckedChangeListener(updater);

        new AlertDialog.Builder(this)
                .setTitle("Pre-Injection Checklist")
                .setView(view)
                .setNegativeButton("Close", null)
                .setPositiveButton("Proceed to Log", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        showLogDialog(store.getSuggestedNextSite(currentLogs), true);
                    }
                })
                .show();
    }

    private void showLogDetailsDialog(final InjectionLog log) {
        SimpleDateFormat fmt = new SimpleDateFormat("EEEE, d MMM yyyy 'at' hh:mm a", Locale.US);
        String msg = "Site: " + log.getSite().label
                + "\nDose: " + String.format(Locale.US, "%.2f mg", log.doseMg)
                + "\nDate: " + fmt.format(new Date(log.timestampMs))
                + "\nComfort: " + log.comfort + " / 5"
                + "\nNew Needle: " + (log.newNeedle ? "Yes" : "Not noted");
        if (!log.note.isEmpty()) {
            msg += "\nNotes: " + log.note;
        }
        new AlertDialog.Builder(this)
                .setTitle("Injection Details")
                .setMessage(msg)
                .setNegativeButton("Close", null)
                .setPositiveButton("Delete Entry", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        store.deleteLog(log.id);
                        refreshAll();
                        Toast.makeText(MainActivity.this, "Entry deleted", Toast.LENGTH_SHORT).show();
                    }
                })
                .show();
    }

    private void showEditDoseDialog() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        input.setText(String.format(Locale.US, "%.2f", store.getDailyDoseMg()));
        input.setHint("e.g. 0.50");
        input.setPadding(dp(20), dp(14), dp(20), dp(14));

        new AlertDialog.Builder(this)
                .setTitle("Prescribed Daily Dose (mg)")
                .setMessage("Enter the daily dose programmed by your healthcare provider.")
                .setView(input)
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Save", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        try {
                            double val = Double.parseDouble(input.getText().toString().trim());
                            if (val > 0 && val <= 20) {
                                store.setDailyDoseMg(val);
                                refreshAll();
                                return;
                            }
                        } catch (NumberFormatException ignored) {
                        }
                        Toast.makeText(MainActivity.this, "Enter a value between 0.01 and 20 mg",
                                Toast.LENGTH_SHORT).show();
                    }
                })
                .show();
    }

    private void showPickCartridgeDialog() {
        final int[] sizes = new int[]{6, 12, 20};
        final String[] labels = new String[]{"6 mg cartridge", "12 mg cartridge", "20 mg cartridge"};
        int checked = 1;
        int cur = store.getCartridgeSizeMg();
        for (int i = 0; i < sizes.length; i++) {
            if (sizes[i] == cur) checked = i;
        }
        new AlertDialog.Builder(this)
                .setTitle("Select Cartridge Strength")
                .setSingleChoiceItems(labels, checked, new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        store.setCartridgeSizeMg(sizes[which]);
                        refreshAll();
                        dialog.dismiss();
                    }
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void confirmNewCartridge() {
        new AlertDialog.Builder(this)
                .setTitle("Start New Cartridge?")
                .setMessage("This resets remaining volume to " + store.getCartridgeSizeMg()
                        + " mg, resets the 28-day in-use timer, and resets room-temp days to 0.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Start Fresh", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        store.startNewCartridge();
                        refreshAll();
                        Toast.makeText(MainActivity.this, "New cartridge started", Toast.LENGTH_SHORT).show();
                    }
                })
                .show();
    }

    private void showTimePicker() {
        new TimePickerDialog(this, new TimePickerDialog.OnTimeSetListener() {
            @Override public void onTimeSet(TimePicker view, int hourOfDay, int minute) {
                store.setReminderTime(hourOfDay, minute);
                if (store.isReminderEnabled()) {
                    ReminderScheduler.scheduleDaily(MainActivity.this, hourOfDay, minute);
                }
                refreshAll();
            }
        }, store.getReminderHour(), store.getReminderMinute(), false).show();
    }

    private void exportCsv() {
        if (currentLogs.isEmpty()) {
            Toast.makeText(this, "No injection logs to export yet", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            File dir = new File(getCacheDir(), "exports");
            if (!dir.exists() && !dir.mkdirs()) {
                throw new Exception("Unable to create export directory");
            }
            String fileName = "easypod_injection_log.csv";
            File file = new File(dir, fileName);
            String csv = store.buildCsv(currentLogs);
            FileOutputStream fos = new FileOutputStream(file);
            fos.write(csv.getBytes(StandardCharsets.UTF_8));
            fos.close();

            Uri uri = CsvExportProvider.getExportUri(fileName);
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType("text/csv");
            share.putExtra(Intent.EXTRA_SUBJECT, "Easypod Injection Log");
            share.putExtra(Intent.EXTRA_STREAM, uri);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(share, "Export Injection Log (CSV)"));
        } catch (Exception e) {
            Toast.makeText(this, "Export failed: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF_PERM) {
            if (grantResults.length == 0 || grantResults[0] != PackageManager.PERMISSION_GRANTED) {
                store.setReminderEnabled(false);
                ReminderScheduler.cancel(this);
                refreshAll();
                Toast.makeText(this,
                        "Notification permission denied — daily reminder turned off",
                        Toast.LENGTH_LONG).show();
            }
        }
    }

    private String formatDaysAgo(int days) {
        if (days <= 0) return "Today";
        if (days == 1) return "Yesterday";
        return days + " days ago";
    }

    private String formatTime(int hour, int minute) {
        int h12 = hour % 12;
        if (h12 == 0) h12 = 12;
        String ampm = hour < 12 ? "AM" : "PM";
        return String.format(Locale.US, "%02d:%02d %s", h12, minute, ampm);
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private class HistoryAdapter extends BaseAdapter {
        private final SimpleDateFormat fmt = new SimpleDateFormat("EEE, d MMM · hh:mm a", Locale.US);

        @Override public int getCount() { return currentLogs.size(); }
        @Override public Object getItem(int position) { return currentLogs.get(position); }
        @Override public long getItemId(int position) { return position; }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            View v = convertView;
            if (v == null) {
                v = LayoutInflater.from(MainActivity.this)
                        .inflate(R.layout.item_injection_log, parent, false);
            }
            InjectionLog log = currentLogs.get(position);
            TextView tvSite = v.findViewById(R.id.tvLogSite);
            TextView tvDT = v.findViewById(R.id.tvLogDateTime);
            TextView tvNote = v.findViewById(R.id.tvLogNote);
            TextView tvDose = v.findViewById(R.id.tvLogDose);
            TextView tvNeedle = v.findViewById(R.id.tvLogNeedleBadge);

            tvSite.setText(log.getSite().label);
            tvDT.setText(fmt.format(new Date(log.timestampMs)));
            tvDose.setText(String.format(Locale.US, "%.2f mg", log.doseMg));
            tvNeedle.setVisibility(log.newNeedle ? View.VISIBLE : View.GONE);

            if (log.note != null && !log.note.isEmpty()) {
                tvNote.setText(log.note);
                tvNote.setVisibility(View.VISIBLE);
            } else {
                tvNote.setVisibility(View.GONE);
            }
            return v;
        }
    }
}
