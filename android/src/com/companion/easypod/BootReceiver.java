package com.companion.easypod;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            DataStore store = new DataStore(context);
            if (store.isReminderEnabled()) {
                ReminderScheduler.scheduleDaily(context, store.getReminderHour(), store.getReminderMinute());
            }
        }
    }
}
