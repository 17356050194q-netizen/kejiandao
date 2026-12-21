package io.kejiandao.timetable;

import android.content.ContentProviderOperation;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Reminders;
import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.json.*;

// Calendar Provider is used only after an explicit user action. No reading of
// other events' titles or descriptions. Limit writes and removal to the active
// table, bound calendar, our package, and our own per-lesson identifier.
final class CalendarSync {
    private static final int LIMIT=5500;
    private static final String PREF="local_calendar_bindings";
    private static final String MARK=Events.CUSTOM_APP_URI;
    private static final String OWNER=Events.CUSTOM_APP_PACKAGE;
    private final ContentResolver resolver;
    private final Context ctx;
    private final String pkg;
    private final SharedPreferences prefs;
    private final ArrayList<ContentProviderOperation> batch=new ArrayList<>();
    private final String zone=ZoneId.systemDefault().getId();
    private final String tableId,prefix;
    private long calendar;
    private String calendarName;
    private final JSONObject binding;
    private static final class Entry {
        final long id;
        final String uri;
        Entry(long id,String uri){this.id=id;this.uri=uri;}
    }
    private static final class Target {
        final long id;
        final boolean local;
        final String name;
        Target(long id,String name,boolean local){this.id=id;this.name=name;this.local=local;}
    }
    static String info(Context c,String id){
        if(id==null||!id.matches("[a-z0-9]{5,48}"))return "{}";
        return c.getSharedPreferences(PREF,0).getString(id,"{}");
    }
    CalendarSync(Context context,String id)throws Exception {
        if(id==null||!id.matches("[a-z0-9]{5,48}"))throw new IllegalArgumentException();
        ctx=context.getApplicationContext();resolver=ctx.getContentResolver();pkg=ctx.getPackageName();
        tableId=id;prefix="kjd://"+pkg+"/timetable/"+id+"/";
        prefs=ctx.getSharedPreferences(PREF,0);
        binding=new JSONObject(info(ctx,id));
    }
    static JSONObject message(String state,String text){
        try{return new JSONObject().put("state",state).put("message",text);}
        catch(Exception e){return new JSONObject();}
    }
    private List<Target> calendars(){
        ArrayList<Target> targets=new ArrayList<>();
        String[] projection={Calendars._ID,Calendars.CALENDAR_DISPLAY_NAME,Calendars.ACCOUNT_TYPE,Calendars.ACCOUNT_NAME,Calendars.NAME,Calendars.VISIBLE};
        try(Cursor r=resolver.query(Calendars.CONTENT_URI,projection,
              Calendars.CALENDAR_ACCESS_LEVEL+">=? AND "+Calendars.DELETED+"=0",
              new String[]{Integer.toString(Calendars.CAL_ACCESS_CONTRIBUTOR)},null)){
            if(r==null)return targets;
            while(r.moveToNext()){
                boolean own=CalendarContract.ACCOUNT_TYPE_LOCAL.equals(r.getString(2))&&pkg.equals(r.getString(3))&&pkg.equals(r.getString(4));
                if(!own&&r.getInt(5)!=1&&r.getLong(0)!=binding.optLong("calendar"))continue;
                String name=r.getString(1);
                Target target=new Target(r.getLong(0),name==null||name.isEmpty()?"手机日历":name,own);
                if(own)targets.add(0,target);else targets.add(target);
            }
        }
        return targets;
    }
    private Target createLocal(){
        // Android's documented ACCOUNT_TYPE_LOCAL allows an on-device calendar
        // without registering an Internet account or contacting a sync service.
        Uri uri=Calendars.CONTENT_URI.buildUpon()
            .appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER,"true")
            .appendQueryParameter(Calendars.ACCOUNT_NAME,pkg)
            .appendQueryParameter(Calendars.ACCOUNT_TYPE,CalendarContract.ACCOUNT_TYPE_LOCAL).build();
        String name=ctx.getString(R.string.app_name)+" · 本机课表";
        ContentValues v=new ContentValues();
        v.put(Calendars.ACCOUNT_NAME,pkg);v.put(Calendars.ACCOUNT_TYPE,CalendarContract.ACCOUNT_TYPE_LOCAL);
        v.put(Calendars.NAME,pkg);v.put(Calendars.CALENDAR_DISPLAY_NAME,name);
        v.put(Calendars.CALENDAR_COLOR,0xff367ad9);v.put(Calendars.CALENDAR_ACCESS_LEVEL,Calendars.CAL_ACCESS_OWNER);
        v.put(Calendars.CALENDAR_TIME_ZONE,zone);v.put(Calendars.VISIBLE,1);v.put(Calendars.SYNC_EVENTS,1);
        v.put(Calendars.OWNER_ACCOUNT,pkg);v.put(Calendars.ALLOWED_REMINDERS,"1");v.put(Calendars.MAX_REMINDERS,5);
        Uri result=resolver.insert(uri,v);
        if(result==null)throw new IllegalStateException();
        return new Target(ContentUris.parseId(result),name,true);
    }
    private JSONObject choices(List<Target> targets,boolean requested)throws JSONException {
        JSONArray list=new JSONArray();
        for(Target t:targets){
            if(list.length()==40)break;
            list.put(new JSONObject().put("id",t.id).put("title",t.name).put("local",t.local));
        }
        if(list.length()==0)return message("error",requested?"手机当前没有已有的可写日历。可以点下方「一键写入系统日历」尝试新建本机日历。":"手机未提供可写的日历，请先在系统日历中启用日程，或保存 .ics 文件。");
        return message("choose",(requested?"":"此手机无法创建本机课表日历。")+"请选一个可写的日历，使用账号日历时日程可能同步到云端。").put("options",list);
    }
    private ArrayList<Entry> entries(){
        ArrayList<Entry> items=new ArrayList<>();
        String filter=Events.CALENDAR_ID+"=? AND "+OWNER+"=? AND "+MARK+" LIKE ? AND "+Events.DELETED+"=0";
        try(Cursor rows=resolver.query(Events.CONTENT_URI,new String[]{Events._ID,MARK},filter,
                new String[]{Long.toString(calendar),pkg,prefix+"%"},null)){
            if(rows==null)throw new IllegalStateException();
            while(rows.moveToNext()){
                String key=rows.getString(1);
                if(key!=null&&key.startsWith(prefix)&&key.substring(prefix.length()).matches("[a-z0-9]{5,48}/[0-9]{1,2}"))
                    items.add(new Entry(rows.getLong(0),key));
            }
        }
        return items;
    }
    private void flush(boolean always)throws Exception {
        if(batch.isEmpty()||!always&&batch.size()<75)return;
        resolver.applyBatch(CalendarContract.AUTHORITY,batch);
        batch.clear();
    }
    private ContentProviderOperation.Builder own(ContentProviderOperation.Builder op,Entry row){
        return op.withSelection(Events._ID+"=? AND "+Events.CALENDAR_ID+"=? AND "+OWNER+"=? AND "+MARK+"=? AND "+Events.DELETED+"=0",
            new String[]{Long.toString(row.id),Long.toString(calendar),pkg,row.uri}).withExpectedCount(1);
    }
    private void remove(Entry row)throws Exception {
        batch.add(own(ContentProviderOperation.newDelete(Events.CONTENT_URI),row).build());
        flush(false);
    }
    private void put(String marker,Store.Meeting m,Entry old,int minutes,int previous)throws Exception {
        ContentValues v=new ContentValues();
        v.put(Events.TITLE,m.name);v.put(Events.EVENT_LOCATION,m.room);
        v.put(Events.DESCRIPTION,m.teacher.isEmpty()?ctx.getString(R.string.app_name):"教师  "+m.teacher+"\n"+ctx.getString(R.string.app_name));
        v.put(Events.DTSTART,m.time(false));v.put(Events.DTEND,m.time(true));
        v.put(Events.EVENT_TIMEZONE,zone);v.put(Events.ALL_DAY,0);
        v.put(Events.HAS_ALARM,minutes>0?1:0);
        int ref=batch.size();
        if(old==null){
            v.put(Events.CALENDAR_ID,calendar);v.put(OWNER,pkg);v.put(MARK,marker);
            batch.add(ContentProviderOperation.newInsert(Events.CONTENT_URI).withValues(v).build());
        }else{
            batch.add(own(ContentProviderOperation.newUpdate(Events.CONTENT_URI),old).withValues(v).build());
            // Scope alarm replacement to this app's previous/current settings
            // on this particular event. Preserve all unrelated reminders.
            if(previous>0||minutes>0){
                batch.add(ContentProviderOperation.newDelete(Reminders.CONTENT_URI)
                    .withSelection(Reminders.EVENT_ID+"=? AND "+Reminders.METHOD+"=? AND "+Reminders.MINUTES+" IN (?,?)",
                        new String[]{String.valueOf(old.id),String.valueOf(Reminders.METHOD_ALERT),String.valueOf(previous>0?previous:-999),String.valueOf(minutes>0?minutes:-999)}).build());
            }
        }
        if(minutes>0){
            ContentProviderOperation.Builder alarm=ContentProviderOperation.newInsert(Reminders.CONTENT_URI)
                .withValue(Reminders.METHOD,Reminders.METHOD_ALERT).withValue(Reminders.MINUTES,minutes);
            if(old==null)alarm.withValueBackReference(Reminders.EVENT_ID,ref);
            else alarm.withValue(Reminders.EVENT_ID,old.id);
            batch.add(alarm.build());
        }
        flush(false);
    }
    JSONObject execute(String operation,int lead,long selected)throws Exception {
        Store data=Store.read(ctx);
        if(data==null||!data.id.equals(tableId))return message("error","当前课表已更换，请重新打开日历设置。");
        if("list".equals(operation))return choices(calendars(),true);
        boolean erase="remove".equals(operation);
        if(!erase&&!"write".equals(operation))return message("error","操作无效，请重试。");
        if(!erase&&data.demo)return message("demo","请先导入自己的课表，避免把示例课程写入日历。");
        if(!erase&&(lead<0||lead>120))return message("error","请重新选择提前提醒时间。");
        LinkedHashMap<String,Store.Meeting> expected=new LinkedHashMap<>();
        if(!erase)for(int day=0;day<7*data.weeks;day++){
            LocalDate date=data.start.plusDays(day);
            for(Store.Meeting m:data.day(date)){
                if(!m.courseId.matches("[a-z0-9]{5,48}")||m.time(false)>=m.time(true))
                    return message("error","课程时间无效，请先检查课表。");
                expected.put(prefix+m.courseId+"/"+data.week(date),m);
                if(expected.size()>LIMIT)return message("error","日程超过 5500 条，请按学期分开写入。");
            }
        }
        if(!erase&&expected.isEmpty())return message("error","课表里还没有课，请先添加课程。");
        long bound=binding.optLong("calendar",0);
        if(erase&&bound<=0)return message("removed","这张课表没有通过本应用写入的日程。");
        List<Target> targets=calendars();
        Target target=null;
        // A prior binding wins. Never migrate a schedule to another account
        // implicitly, even after revocation or a calendar being disabled.
        long wanted=bound>0?bound:selected;
        for(Target t:targets)if(wanted>0?t.id==wanted:t.local){target=t;break;}
        if(target==null&&bound>0)return message("error","找不到上次写入的日历。请在手机日历中确认账号和读写权限。");
        if(target==null&&selected>0)return choices(targets,false);
        if(target==null){
            try{target=createLocal();}catch(Exception e){return choices(targets,false);}
        }
        calendar=target.id;calendarName=target.name;
        ArrayList<Entry> current=entries();
        if(binding.optBoolean("unverified",false)&&!erase)
            return message("error","上次写入的标记无法核对。请先在系统日历确认，避免重复写入。");
        if(erase){
            for(Entry row:current)remove(row);
            flush(true);
            if(!entries().isEmpty())return message("error","仍有部分日程未移除，请稍后重试。");
            if(!prefs.edit().remove(tableId).commit())throw new IOException("storage");
            return message("removed","已移除 "+current.size()+" 条本课表日程，其他日程已保留。").put("count",current.size());
        }
        HashMap<String,Entry> old=new HashMap<>();
        ArrayList<Entry> stale=new ArrayList<>();
        for(Entry row:current){
            if(expected.containsKey(row.uri)&&!old.containsKey(row.uri))old.put(row.uri,row);
            else stale.add(row);
        }
        int previous=binding.optInt("lead",-1);
        JSONObject record=new JSONObject().put("calendar",calendar).put("name",calendarName).put("local",target.local)
            .put("count",current.size()).put("lead",lead).put("pending",true);
        if(!prefs.edit().putString(tableId,record.toString()).commit())throw new IOException("storage");
        int created=0;
        for(Map.Entry<String,Store.Meeting> e:expected.entrySet()){
            Entry row=old.get(e.getKey());
            put(e.getKey(),e.getValue(),row,lead,previous);
            if(row==null)created++;
        }
        flush(true);
        for(Entry row:stale)remove(row);
        flush(true);
        ArrayList<Entry> complete=entries();
        HashSet<String> keys=new HashSet<>();
        for(Entry row:complete)keys.add(row.uri);
        if(complete.size()!=expected.size()||!keys.equals(expected.keySet())){
            record.put("unverified",true);
            if(!prefs.edit().putString(tableId,record.toString()).commit())throw new IOException("storage");
            return message("error","日历未返回完整的写入标记。请先在系统日历核对，避免再次导入。");
        }
        record.put("count",complete.size()).put("pending",false).put("time",System.currentTimeMillis());
        if(!prefs.edit().putString(tableId,record.toString()).commit())throw new IOException("storage");
        String text="共 "+complete.size()+" 条日程，新增 "+created+" 条，更新 "+old.size()+" 条";
        if(!stale.isEmpty())text+="，移除 "+stale.size()+" 条";
        return message("ok",text+"。").put("name",calendarName).put("count",complete.size())
            .put("first",expected.values().iterator().next().time(false)).put("local",target.local);
    }
}
