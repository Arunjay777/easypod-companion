package com.companion.easypod;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.List;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "easypod_daily_reminder";
    private static final int NOTIFICATION_ID = 2001;

    @Override
    public void onReceive(Context context, Intent intent) {
        DataStore store = new DataStore(context);
        List<InjectionLog> logs = store.getLogs();
        if (store.isLoggedToday(logs)) {
            return; // Already logged today
        }

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        ensureChannel(nm);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(context, 0, openIntent, flags);

        InjectionSite nextSite = store.getSuggestedNextSite(logs);
        String body = "Time to log your daily Easypod™ injection. Suggested site: " + nextSite.label + ".";

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(context, CHANNEL_ID);
        } else {
            builder = new Notification.Builder(context);
        }

        builder.setSmallIcon(R.drawable.ic_bell)
                .setContentTitle("Easypod Companion Reminder")
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(pi)
                .setAutoCancel(true);

        nm.notify(NOTIFICATION_ID, builder.build());
    }

    public static void ensureChannel(NotificationManager nm) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "Daily Injection Reminders",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription("Daily reminder to administer and log your Easypod injection.");
            nm.createNotificationChannel(ch);
        }
    }
}
