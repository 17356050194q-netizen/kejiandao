package io.kejiandao.timetable;

import android.content.Context;
import android.graphics.Color;
import android.util.AtomicFile;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

// The widget and reminders read exactly the same atomic snapshot as the app.
// A separate file per wallpaper keeps photo data out of timetable backups.
final class Store {
    private static AtomicFile data(Context c) {
        return new AtomicFile(new File(c.getFilesDir(), "kejiandao.json"));
    }
    static synchronized String load(Context c) {
        AtomicFile f = data(c);
        if (!f.getBaseFile().exists() && !new File(f.getBaseFile().getPath()+".bak").exists()) return "";
        try { return new String(f.readFully(), StandardCharsets.UTF_8); }
        catch (Exception e) { return "unreadable"; }
    }
    static synchronized boolean write(Context c,String json) {
        if (json == null || json.length() > 3600000) return false;
        AtomicFile f=data(c);
        FileOutputStream out=null;
        try {
            new Store(json);
            out=f.startWrite();
            out.write(json.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
            return true;
        } catch(Exception e) {
            if(out!=null)f.failWrite(out);
            return false;
        }
    }
    static File photo(Context c,String id) {
        if (id==null || !id.matches("[a-z0-9]{5,48}"))throw new IllegalArgumentException();
        return new File(c.getFilesDir(),"wall-"+id+".jpg");
    }
    static Store read(Context c) {
        try { return new Store(load(c)); } catch(Exception e) {return null;}
    }
    final JSONObject table,prefs,colors;
    final LocalDate start;
    final int weeks;
    final JSONArray courses,slots;
    final boolean demo;
    final String id;
    private Store(String raw)throws Exception {
        JSONObject state=new JSONObject(raw);
        if (state.getInt("schema")!=1)throw new IllegalArgumentException();
        prefs=state.getJSONObject("prefs");
        colors=state.optJSONObject("widgetColors");
        JSONArray all=state.getJSONArray("tables");
        id=state.getString("active");
        JSONObject found=null;
        for(int i=0;i<all.length();i++) {
            JSONObject t=all.getJSONObject(i);
            if(id.equals(t.getString("id")))found=t;
        }
        if(found==null)throw new IllegalArgumentException();
        table=found;
        demo=table.optBoolean("demo",false);
        start=LocalDate.parse(table.getString("start"));
        weeks=table.getInt("weeks");
        courses=table.getJSONArray("courses");
        slots=table.getJSONArray("slots");
    }
    int week(LocalDate d){return (int)Math.floorDiv(ChronoUnit.DAYS.between(start,d),7)+1;}
    int color(String name, int fallback){
        try{return Color.parseColor(colors.getString(name));}
        catch(Exception e){return fallback;}
    }
    static class Meeting {
        String courseId,name,room,teacher;
        LocalDate date;
        LocalTime begin,end;
        int color;
        long time(boolean finish) {
            return LocalDateTime.of(date,finish?end:begin).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        }
        String label(){return begin+"–"+end;}
    }
    List<Meeting> day(LocalDate date) {
        int w=week(date);
        List<Meeting> result=new ArrayList<>();
        if(w<1 || w>weeks)return result;
        for(int i=0;i<courses.length();i++)try {
            JSONObject c=courses.getJSONObject(i);
            if(c.getInt("day")!=date.getDayOfWeek().getValue())continue;
            boolean yes=false;
            JSONArray pattern=c.getJSONArray("weeks");
            for(int j=0;j<pattern.length();j++)if(pattern.optInt(j)==w){yes=true;break;}
            if(!yes)continue;
            Meeting item=new Meeting();
            item.date=date;
            item.courseId=c.getString("id");
            item.name=c.getString("name");
            item.room=c.optString("room","");
            item.teacher=c.optString("teacher","");
            item.begin=LocalTime.parse(slots.getJSONArray(c.getInt("from")-1).getString(0));
            item.end=LocalTime.parse(slots.getJSONArray(c.getInt("to")-1).getString(1));
            item.color=color("accent",0xff2872dc);
            try {
                int index=c.optInt("color",0);
                item.color=Color.parseColor(colors.getJSONArray("palette").getString(index));
            } catch(Exception ignored){}
            result.add(item);
        }catch(Exception ignored){}
        result.sort(Comparator.comparing(m -> m.begin));
        return result;
    }
    Meeting find(String courseId,String date) {
        try {
            for(Meeting m:day(LocalDate.parse(date)))if(m.courseId.equals(courseId))return m;
        }catch(Exception ignored){}
        return null;
    }
}
