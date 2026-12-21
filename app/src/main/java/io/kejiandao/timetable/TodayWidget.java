package io.kejiandao.timetable;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.*;

public final class TodayWidget extends AppWidgetProvider {
    private static final String NAV="io.kejiandao.WIDGET_DAY";
    private static final String PINNED="io.kejiandao.WIDGET_PINNED";
    private static final String PREF="widget_dates";
    private static final int FLAGS=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
    static int[] ids(Context c){
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TodayWidget.class));
    }
    static void refresh(Context c){
        int[] widgets=ids(c);
        if(widgets.length>0)new TodayWidget().onUpdate(c,AppWidgetManager.getInstance(c),widgets);
    }
    // Kept in memory only. A late return from the launcher or a manual
    // addition must never bounce someone out of a newly opened app.
    private static long lastRequest,confirmedAt;
    static PendingIntent pinResult(Context c,long request){
        Intent result=new Intent(c,TodayWidget.class).setAction(PINNED).putExtra("request",request);
        return PendingIntent.getBroadcast(c,0,result,PendingIntent.FLAG_CANCEL_CURRENT|PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_ONE_SHOT);
    }
    static boolean justConfirmed(long request){
        return request>0 && request==lastRequest && SystemClock.elapsedRealtime()-confirmedAt<2500;
    }
    static Bundle pinPreview(Context c){
        Store s=Store.read(c);
        if(s==null)return null;
        Bundle extras=new Bundle();
        // Only send the current day to the launcher for this user-initiated
        // request. The public widget picker always uses fictional examples.
        extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
            render(c,AppWidgetManager.INVALID_APPWIDGET_ID,s,Bundle.EMPTY));
        return extras;
    }
    @Override public void onUpdate(Context c, AppWidgetManager wm,int[] ids){
        Store data=Store.read(c);
        for(int id:ids)update(c,wm,id,data,wm.getAppWidgetOptions(id));
    }
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager wm,int id,Bundle b){
        update(c,wm,id,Store.read(c),b);
    }
    @Override public void onDeleted(Context c,int[] ids) {
        SharedPreferences.Editor p=c.getSharedPreferences(PREF,0).edit();
        for(int id:ids)p.remove("date"+id).remove("offset"+id);
        p.apply();
    }
    private static int offset(Context c,int id){
        SharedPreferences p=c.getSharedPreferences(PREF,0);
        return LocalDate.now().toString().equals(p.getString("date"+id,""))?p.getInt("offset"+id,0):0;
    }
    @Override public void onReceive(Context c,Intent intent){
        if(PINNED.equals(intent.getAction())){
            lastRequest=intent.getLongExtra("request",0);
            confirmedAt=SystemClock.elapsedRealtime();
            refresh(c);
            return;
        }
        if(!NAV.equals(intent.getAction())){super.onReceive(c,intent);return;}
        int id=intent.getIntExtra("id",-1),d=intent.getIntExtra("d",0);
        if(id<0||Math.abs(d)>1)return;
        int delta=d==0?0:Math.min(366,Math.max(-366,offset(c,id)+d));
        c.getSharedPreferences(PREF,0).edit().putInt("offset"+id,delta).putString("date"+id,LocalDate.now().toString()).apply();
        onUpdate(c,AppWidgetManager.getInstance(c),new int[]{id});
    }
    private static PendingIntent step(Context c,int id,int diff){
        Intent i=new Intent(c,TodayWidget.class).setAction(NAV)
            .setData(Uri.parse("kjd://widget/"+id+"/"+diff)).putExtra("id",id).putExtra("d",diff);
        return PendingIntent.getBroadcast(c,0,i,FLAGS);
    }
    static PendingIntent open(Context c,LocalDate date,String course){
        Intent i=new Intent(c,MainActivity.class).setAction("io.kejiandao.SHOW")
            .setData(new Uri.Builder().scheme("kjd").authority("show").appendPath(date.toString()).appendPath(course).build())
            .putExtra("course",course).putExtra("date",date.toString())
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c,0,i,FLAGS);
    }
    private static void text(RemoteViews v,int id,String t,int color){
        v.setTextViewText(id,t);v.setTextColor(id,color);
    }
    private static Bitmap illustration(Context c,Store s,int width,int height,boolean empty){
        if(s==null||s.colors==null||!s.prefs.optBoolean("widgetArt",true))return null;
        String art=s.colors.optString("art","");
        boolean custom="photo".equals(art);
        if(!custom&&!empty)return null;
        if(!custom&&!art.matches("pixel|pink|night"))return null;
        int w=Math.min(660,Math.max(240,width*2)),h=Math.min(550,Math.max(120,Math.round(w*height/(float)width)));
        try(InputStream stream=custom?new FileInputStream(Store.photo(c,s.colors.optString("wall",""))):c.getAssets().open("ui/images/"+art+".webp")){
            BitmapFactory.Options opts=new BitmapFactory.Options();
            opts.inSampleSize=2;
            Bitmap img=BitmapFactory.decodeStream(stream,null,opts);
            if(img==null)return null;
            Bitmap out=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
            Canvas canvas=new Canvas(out);
            Path p=new Path();float r=Math.max(10,w*24f/width);
            p.addRoundRect(new RectF(0,0,w,h),r,r,Path.Direction.CW);
            canvas.clipPath(p);
            float scale=Math.max(w/(float)img.getWidth(),h/(float)img.getHeight());
            scale*=custom?Math.max(1,Math.min(2.2f,(float)s.colors.optDouble("zoom",100)/100f)):1;
            // Keep the character in the right third on tall launcher grids.
            float x=(w-img.getWidth()*scale)*(custom?(float)s.colors.optDouble("x",50)/100:.71f);
            float y=(h-img.getHeight()*scale)*(custom?(float)s.colors.optDouble("y",50)/100:.86f);
            Paint pat=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
            pat.setAlpha(custom?46:40);
            canvas.drawBitmap(img,null,new RectF(x,y,x+img.getWidth()*scale,y+img.getHeight()*scale),pat);
            img.recycle();
            return out;
        }catch(Exception ignored){return null;}
    }
    private static RemoteViews render(Context c,int id,Store s,Bundle b){
        boolean preview=id==AppWidgetManager.INVALID_APPWIDGET_ID;
        boolean landscape=c.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
        int width=Math.max(180,b.getInt(landscape?AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH:AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,300));
        int height=Math.max(90,b.getInt(landscape?AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT:AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,146));
        LocalDate now=LocalDate.now(),date=preview?now:now.plusDays(offset(c,id));
        int ink=s==null?0xff203958:s.color("ink",0xff203958);
        int muted=s==null?0xff59667e:s.color("muted",0xff59667e);
        int accent=s==null?0xff236aca:s.color("accent",0xff236aca);
        int bg=s==null?0xffecf3ff:s.color("bg",0xffecf3ff);
        int opacity=s==null?92:Math.max(0,Math.min(100,s.prefs.optInt("widgetOpacity",92)));
        String tone=s==null?"auto":s.prefs.optString("widgetTone","auto");
        if("dark".equals(tone)){ink=0xff132637;muted=0xff374455;accent=0xff0c5192;bg=0xfff5f9ff;}
        if("light".equals(tone)){ink=0xffffffff;muted=0xffe3e9f4;accent=0xffaadfff;bg=0xff182532;}
        String school=c.getString(R.string.app_name);
        if(s!=null) {
            String actual=s.table.optString("school","");
            if(s.prefs.optBoolean("widgetSchool",true)) school=actual.isEmpty()?s.table.optString("name",school):actual;
            if(s.demo)school=actual.isEmpty()?"示例课表":school+" · 示例";
        } else if(BuildConfig.CAMPUS)school="南昌工学院";
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.today_widget);
        v.setInt(R.id.background,"setColorFilter",bg);
        v.setInt(R.id.background,"setImageAlpha",Math.round(opacity*2.55f));
        if(!preview){
            v.setOnClickPendingIntent(R.id.widget,open(c,date,""));
            v.setOnClickPendingIntent(R.id.school,open(c,date,""));
            v.setOnClickPendingIntent(R.id.day,step(c,id,0));
            v.setOnClickPendingIntent(R.id.prev,step(c,id,-1));
            v.setOnClickPendingIntent(R.id.next,step(c,id,1));
        }
        v.setTextColor(R.id.prev,muted);v.setTextColor(R.id.next,muted);
        text(v,R.id.school,school,ink);
        String label=DateTimeFormatter.ofPattern("M.dd",Locale.CHINA).format(date)+"  周"+"一二三四五六日".charAt(date.getDayOfWeek().getValue()-1);
        text(v,R.id.day,label,date.equals(now)?ink:accent);
        v.setContentDescription(R.id.day,label+"，点击回到今天");
        if(width<250){
            v.setTextViewTextSize(R.id.day,TypedValue.COMPLEX_UNIT_SP,12);
            v.setTextViewTextSize(R.id.school,TypedValue.COMPLEX_UNIT_SP,12);
        }
        List<Store.Meeting> list=s==null?new ArrayList<>():s.day(date);
        int rowHeight=Math.max(22,(int)Math.ceil(23*c.getResources().getConfiguration().fontScale));
        int capacity=Math.min(8,Math.max(1,(height-50)/rowHeight));
        boolean hideCompleted=s!=null && s.prefs.optBoolean("hideFinished",false);
        int total=list.size(),gone=0;
        if(date.equals(now)){
            for(Store.Meeting m:list)if(!m.end.isAfter(LocalTime.now()))gone++;
            if(hideCompleted)list.removeIf(m->!m.end.isAfter(LocalTime.now()));
        }
        boolean empty=list.isEmpty();
        Bitmap art=!preview&&opacity>15?illustration(c,s,width,height,empty):null;
        if(art!=null){
            v.setImageViewBitmap(R.id.widget_art,art);
            v.setInt(R.id.widget_art,"setImageAlpha",Math.round(opacity*2.55f));
        }
        v.setViewVisibility(R.id.widget_art,art!=null?View.VISIBLE:View.GONE);
        v.setViewVisibility(R.id.widget_empty,empty?View.VISIBLE:View.GONE);
        v.setViewVisibility(R.id.widget_list,empty?View.GONE:View.VISIBLE);
        v.setViewVisibility(R.id.more,View.GONE);
        v.removeAllViews(R.id.widget_list);
        if(empty){
            v.setViewVisibility(R.id.widget_cat,height>115?View.VISIBLE:View.GONE);
            String line=date.equals(now)?"今天没有课啦":"这天没有课啦";
            if(s==null||s.courses.length()==0)line="点这里添加第一门课";
            else if(s.week(date)<1)line="学期还没开始";
            else if(s.week(date)>s.weeks)line="本学期已结束";
            else if(total>0)line="今天的课都上完啦";
            text(v,R.id.empty_label,line,ink);
            if(!preview)v.setOnClickPendingIntent(R.id.widget_empty,open(c,date,""));
        }else{
            boolean more=list.size()>capacity;
            if(more && capacity>1)capacity=Math.min(8,Math.max(1,(height-67)/rowHeight));
            int first=more&&!hideCompleted?Math.min(gone,Math.max(0,list.size()-capacity)):0;
            if(more&&height>=94){
                text(v,R.id.more,"共 "+list.size()+" 节  ·  查看全天  ›",muted);
                v.setViewVisibility(R.id.more,View.VISIBLE);
                if(!preview)v.setOnClickPendingIntent(R.id.more,open(c,date,""));
            }
            for(int j=first;j<Math.min(list.size(),first+capacity);j++){
                Store.Meeting m=list.get(j);
                boolean done=date.equals(now)&&!m.end.isAfter(LocalTime.now());
                boolean live=date.equals(now)&&!m.begin.isAfter(LocalTime.now())&&m.end.isAfter(LocalTime.now());
                RemoteViews row=new RemoteViews(c.getPackageName(),R.layout.widget_meeting);
                row.setInt(R.id.bar,"setBackgroundColor",m.color);
                text(row,R.id.meeting_time,width>289?m.label():m.begin.toString(),done?muted:live?accent:ink);
                text(row,R.id.meeting_title,m.name,done?muted:live?accent:ink);
                text(row,R.id.meeting_room,m.room,done?muted:ink);
                if(m.room.isEmpty())row.setViewVisibility(R.id.meeting_room,View.GONE);
                row.setContentDescription(R.id.meeting,m.label()+" "+m.name+" "+m.room);
                if(!preview)row.setOnClickPendingIntent(R.id.meeting,open(c,date,m.courseId));
                v.addView(R.id.widget_list,row);
            }
        }
        return v;
    }
    private void update(Context c,AppWidgetManager manager,int id,Store s,Bundle b){
        RemoteViews v=render(c,id,s,b);
        try{manager.updateAppWidget(id,v);}
        catch(IllegalArgumentException e){
            // Some third-party launchers allow less bitmap memory than AOSP.
            v.setImageViewBitmap(R.id.widget_art,null);
            v.setViewVisibility(R.id.widget_art,View.GONE);
            try{manager.updateAppWidget(id,v);}catch(Exception ignored){}
        }
    }
}
