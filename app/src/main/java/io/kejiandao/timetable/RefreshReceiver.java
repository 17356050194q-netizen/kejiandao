package io.kejiandao.timetable;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public final class RefreshReceiver extends BroadcastReceiver {
    static final String CHANNEL="classes-v1";
    private static final String ACTION="io.kejiandao.REMINDER";
    private static final String SENT="class_notifications";
    private static final int POST_FLAGS=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
    private static final ExecutorService IO=Executors.newSingleThreadExecutor();
    @Override public void onReceive(Context c,Intent intent){
        PendingResult result=goAsync();
        IO.execute(()->{
            try{
                if(ACTION.equals(intent.getAction()))deliver(c,intent);
                update(c);
            }finally{result.finish();}
        });
    }
    private static NotificationManager manager(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,"上课提醒",NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("按课表在课前提醒，点击查看上课地点");
        nm.createNotificationChannel(channel);
        return nm;
    }
    static void test(Context c){
        try{
            NotificationManager nm=manager(c);
            nm.notify(200,new Notification.Builder(c,CHANNEL)
                .setContentTitle("上课提醒已就绪").setContentText("这是一条测试通知，点此回到课表。")
                .setSmallIcon(R.drawable.ic_bell).setAutoCancel(true).setTimeoutAfter(60000)
                .setContentIntent(TodayWidget.open(c,LocalDate.now(),"")).build());
        }catch(SecurityException ignored){}
    }
    // Re-check the persisted course at fire time to prevent stale alarms
    // after a move, deletion, semester switch or notification opt-out.
    private static synchronized void deliver(Context c,Intent intent){
        Store s=Store.read(c);
        if(s==null||s.demo||!s.id.equals(intent.getStringExtra("table")))return;
        int lead=s.prefs.optInt("reminder",0);
        if(lead<=0||lead!=intent.getIntExtra("lead",0))return;
        long start=intent.getLongExtra("start",0),now=System.currentTimeMillis();
        SharedPreferences sent=c.getSharedPreferences(SENT,Context.MODE_PRIVATE);
        String key=s.id+"/"+start;
        if(now<start-lead*60000L-2000||now>=start+60000||sent.contains(key))return;
        LocalDate date;
        try{date=LocalDate.parse(intent.getStringExtra("date"));}catch(Exception e){return;}
        NotificationManager nm=manager(c);
        if(!nm.areNotificationsEnabled())return;
        boolean posted=false;
        for(Store.Meeting m:s.day(date))if(m.time(false)==start){
            try{
                String title=m.name+"  ·  "+m.begin+" 上课";
                String detail=m.room+(m.room.isEmpty()||m.teacher.isEmpty()?"  ":"  ·  ")+m.teacher;
                Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.ic_bell)
                    .setCategory(Notification.CATEGORY_REMINDER).setContentTitle(title)
                    .setContentText(detail.trim().isEmpty()?m.label():detail)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
                    .setTimeoutAfter(Math.max(60000,m.time(true)-now))
                    .setContentIntent(TodayWidget.open(c,date,m.courseId)).build();
                nm.notify(m.courseId.hashCode(),n);
                posted=true;
            }catch(SecurityException ignored){}
        }
        if(posted){
            SharedPreferences.Editor edit=sent.edit();
            for(String old:sent.getAll().keySet())if(sent.getLong(old,0)<now-86400000L)edit.remove(old);
            edit.putLong(key,start).apply();
        }
    }
    static synchronized void update(Context c){
        TodayWidget.refresh(c);
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        Intent intent=new Intent(c,RefreshReceiver.class).setAction(ACTION);
        PendingIntent old=PendingIntent.getBroadcast(c,72,intent,PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
        if(old!=null)alarms.cancel(old);
        Store s=Store.read(c);
        if(s==null||s.demo||s.courses.length()==0)return;
        int lead=s.prefs.optInt("reminder",0);
        if(lead<=0||lead>120)return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=nm.getNotificationChannel(CHANNEL);
        if(!nm.areNotificationsEnabled()||(channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE))return;
        SharedPreferences sent=c.getSharedPreferences(SENT,Context.MODE_PRIVATE);
        LocalDate today=LocalDate.now(),date=s.start.isAfter(today)?s.start:today;
        LocalDate limit=s.start.plusWeeks(s.weeks);
        final long now=System.currentTimeMillis();
        for(;date.isBefore(limit);date=date.plusDays(1)){
            for(Store.Meeting m:s.day(date)){
                long start=m.time(false),trigger=start-lead*60000L;
                if(start<=now||sent.contains(s.id+"/"+start))continue;
                intent.putExtra("start",start).putExtra("lead",lead).putExtra("date",date.toString()).putExtra("table",s.id);
                // A course can be imported, or a pending inexact alarm can be
                // rescheduled, during the lead window. Remind once, not zero
                // times or on every later skin/task update.
                if(trigger<=now){
                    deliver(c,intent);
                    continue;
                }
                PendingIntent p=PendingIntent.getBroadcast(c,72,intent,POST_FLAGS);
                // The optional special access on Android 12+ can be revoked
                // between the capability check and the scheduling call.
                if(Build.VERSION.SDK_INT<31||alarms.canScheduleExactAlarms()){
                    try{
                        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,trigger,p);
                        return;
                    }catch(SecurityException ignored){}
                }
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,trigger,p);
                return;
            }
        }
    }
}
