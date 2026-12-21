package io.kejiandao.timetable;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.WebView;
import org.json.JSONObject;
import org.json.JSONTokener;
import java.io.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

// The page cannot call Java. A timer polls a string-only protocol created in
// the same-origin course page. Trust neither page output nor content type.
final class PortalPdf {
    interface Listener {
        void onProgress(boolean busy,String message);
        void onFile(String token);
    }
    private static final String CALL="window.__kjdCoursePdf2";
    private static final int MAX64=((PdfInbox.LIMIT+2)/3)*4;
    private static final ExecutorService IO=Executors.newSingleThreadExecutor();
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Context context;
    private final WebView web;
    private final String install;
    private final Listener listener;
    private int revision=0;
    private boolean active=false,closing=false,fetching=false,paused=false;
    private String last="";
    private final Runnable poll=()->query("status",null);
    private final Runnable timeout=()->error("timeout");
    PortalPdf(WebView web,String install,Listener listener) {
        this.web=web;this.context=web.getContext().getApplicationContext();
        this.install=install;this.listener=listener;
    }
    void pause(boolean value){
        paused=value;
        if(value)handler.removeCallbacks(poll);
        else schedule(60);
    }
    void stop(){
        revision++;active=false;fetching=false;last="";
        handler.removeCallbacksAndMessages(null);
    }
    void close(){stop();closing=true;}
    void start(){
        if(closing||fetching)return;
        active=true;
        final int id=revision;
        web.evaluateJavascript(install,result->{
            if(id==revision&&"installed".equals(decode(result)))schedule(80);
        });
    }
    void request(){
        if(fetching||closing)return;
        active=true;
        runInstalled("start",null);
    }
    void download(String url,long length){
        if(closing||fetching)return;
        if(length>PdfInbox.LIMIT){error("large");return;}
        if(url==null||url.length()>6000){error("network");return;}
        active=true;
        runInstalled("download",url);
    }
    private void runInstalled(String action,String arg){
        int id=revision;
        web.evaluateJavascript(install,value->{
            if(closing||id!=revision)return;
            if("installed".equals(decode(value)))query(action,arg);
            else error("missing");
        });
    }
    private void schedule(long ms){
        handler.removeCallbacks(poll);
        if(!closing&&active&&!paused&&!fetching)handler.postDelayed(poll,ms);
    }
    private static String decode(String raw){
        if(raw==null||raw.length()>102400)return "";
        try{
            Object val=new JSONTokener(raw).nextValue();
            return val instanceof String?(String)val:"";
        }catch(Exception e){return "";}
    }
    private void query(String action,String arg){
        if(closing||!active||fetching)return;
        int id=revision;
        String call=CALL+" && "+CALL+"('"+action+"'"+(arg==null?"":","+JSONObject.quote(arg))+")";
        web.evaluateJavascript(call,raw->{
            if(id!=revision||closing||fetching)return;
            String state=decode(raw);
            if(state.isEmpty()&&!"status".equals(action)){error("invalid");return;}
            if(state.startsWith("ready:")){
                try{
                    int count=Integer.parseInt(state.substring(6));
                    if(count<=0||count>MAX64||count%4!=0){error("large");return;}
                    fetching=true;
                    handler.removeCallbacks(poll);
                    listener.onProgress(true,"正在接收课表 PDF…");
                    handler.postDelayed(timeout,35000);
                    chunk(id,0,count,new ByteArrayOutputStream(Math.min(count,131072)));
                }catch(Exception e){error("invalid");}
                return;
            }
            if(state.startsWith("error:")){error(state.substring(6));return;}
            if(!last.equals(state)){
                if("waiting".equals(state))listener.onProgress(false,"已点「输出PDF」，如学校弹出选项，请确认导出。");
                if("reading".equals(state))listener.onProgress(true,"学校正在输出 PDF，下载完成后自动核对。");
                last=state;
            }
            schedule("reading".equals(state)||"waiting".equals(state)?240:850);
        });
    }
    private void chunk(int id,int offset,int count,ByteArrayOutputStream bytes){
        if(id!=revision||closing)return;
        web.evaluateJavascript(CALL+"('chunk',"+offset+")",raw->{
            if(id!=revision||closing)return;
            try{
                String part=decode(raw);
                if(part.length()!=Math.min(49152,count-offset))throw new IOException();
                byte[] b=Base64.decode(part,Base64.NO_WRAP);
                if(b.length==0||bytes.size()+b.length>PdfInbox.LIMIT)throw new IOException();
                bytes.write(b);
                int next=offset+part.length();
                if(next<count){
                    if(next%(49152*8)==0)listener.onProgress(true,"正在接收 PDF · "+(100*next/count)+"%");
                    chunk(id,next,count,bytes);return;
                }
                IO.execute(()->{
                    try{
                        String token=PdfInbox.store(context,new ByteArrayInputStream(bytes.toByteArray()));
                        handler.post(()->{
                            if(id==revision&&!closing){
                                stop();listener.onFile(token);
                            }
                        });
                    }catch(Exception e){handler.post(()->{if(id==revision&&!closing)error("invalid");});}
                });
            }catch(Exception e){error("invalid");}
        });
    }
    private void error(String reason){
        if(closing)return;
        revision++;fetching=false;last="";
        handler.removeCallbacks(timeout);
        String explanation;
        switch(reason){
            case "large": explanation="文件超过 10 MB，请只输出一个学期的课表。";break;
            case "login": explanation="请先在学校登录，进入「个人课表查询」。";break;
            case "missing": explanation="没找到「输出PDF」。请先查询课表，再点网页的导出按钮或下方「提取当前课表」。";break;
            case "origin": explanation="学校在另一个网站提供文件。请用浏览器下载后，选择「导入本地 PDF 课表」。";break;
            case "timeout": explanation="未收到 PDF。请确认学校的导出选项，或切到「列表」点提取。";break;
            case "format": explanation="学校未返回 PDF。请检查登录状态、学期和导出格式，或切到「列表」点提取。";break;
            default: explanation="下载未完成。可切到「列表」点提取，或从浏览器下载后在本地导入。";
        }
        listener.onProgress(false,explanation);
        web.evaluateJavascript(CALL+" && "+CALL+"('reset')",null);
        schedule(850);
    }
}
