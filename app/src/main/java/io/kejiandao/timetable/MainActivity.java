package io.kejiandao.timetable;

import android.Manifest;
import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.database.Cursor;
import android.provider.Settings;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.*;

public final class MainActivity extends Activity {
    private static final int PICK=10, EXPORT=11, PORTAL=12, NOTIFY=13, CALENDAR=14, SCHOOL_FILE=15;
    private static final String ROOT="https://kjd.local/";
    private static final ExecutorService IO=Executors.newSingleThreadExecutor();
    private WebView ui;
    private FrameLayout host;
    private LinearLayout cover;
    private ValueCallback<Uri[]> chooser;
    private int topInset, bottomInset;
    private int contentBarColor=Color.WHITE;
    private boolean ready, dark;
    private boolean recheckAlarms=true;
    private String launch="", pendingSchool="", pendingUrl="";
    private File pendingFile;
    private String pendingName="";
    private Uri calendarFile;
    private String calendarOp="",calendarTable="";
    private int calendarLead;
    private long calendarTarget;
    private boolean calendarBusy;
    private long pendingPin;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Runnable refresh=()->IO.execute(()->RefreshReceiver.update(getApplicationContext()));
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        IO.execute(()->PdfInbox.expire(getApplicationContext()));
        if(saved!=null) {
            pendingSchool=saved.getString("school","");
            pendingUrl=saved.getString("url","");
            if(saved.getBoolean("export"))pendingFile=new File(getCacheDir(),"export.tmp");
            pendingName=saved.getString("exportName","");
            calendarOp=saved.getString("calendarOp","");
            calendarTable=saved.getString("calendarTable","");
            calendarLead=saved.getInt("calendarLead",0);
            calendarTarget=saved.getLong("calendarTarget",0);
        }
        if(saved==null)readLaunch(getIntent());
        Window w=getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if(Build.VERSION.SDK_INT>=29)w.setNavigationBarContrastEnforced(false);
        if(Build.VERSION.SDK_INT>=30)w.setDecorFitsSystemWindows(false);
        host=new FrameLayout(this);
        host.setBackgroundColor(Color.WHITE);
        setContentView(host);
        updateBars(false,Color.WHITE);
        topInset=dp(24);
        host.setOnApplyWindowInsetsListener((v,insets)->{
            int top=insets.getSystemWindowInsetTop(),bottom=insets.getSystemWindowInsetBottom();
            int left=insets.getSystemWindowInsetLeft(),right=insets.getSystemWindowInsetRight();
            if(Build.VERSION.SDK_INT>=30){
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                top=bars.top;left=bars.left;right=bars.right;
                bottom=Math.max(bars.bottom,insets.getInsets(WindowInsets.Type.ime()).bottom);
            }
            topInset=top;bottomInset=bottom;
            v.setPadding(left,0,right,bottom);
            if(ready)emit("insets",String.valueOf(sp(top)));
            return insets.consumeSystemWindowInsets();
        });
        showCover();
        try { ui=new WebView(this); }
        catch(RuntimeException unavailable){webViewError();return;}
        ui.setBackgroundColor(0xfff8fbff);
        ui.setOverScrollMode(View.OVER_SCROLL_NEVER);
        ui.setVerticalScrollBarEnabled(false);
        ui.setHorizontalScrollBarEnabled(false);
        WebSettings s=ui.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setDomStorageEnabled(false);
        s.setTextZoom(100);
        s.setBlockNetworkLoads(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if(BuildConfig.DEBUG)WebView.setWebContentsDebuggingEnabled(true);
        ui.addJavascriptInterface(new LocalApi(),"Island");
        ui.setWebViewClient(new LocalClient());
        ui.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params) {
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=cb;
                boolean photo=false,pdf=false;
                for(String a:params.getAcceptTypes()){
                    if(a.startsWith("image/"))photo=true;
                    if("application/pdf".equals(a))pdf=true;
                }
                Intent it=selectDocument(photo?"image/*":pdf?"application/pdf":"*/*");
                try{startActivityForResult(it,PICK);}
                catch(Exception e){chooser=null;cb.onReceiveValue(null);toast("请先安装系统文件选择器");}
                return true;
            }
        });
        host.addView(ui,0,new FrameLayout.LayoutParams(-1,-1));
        host.requestApplyInsets();
        ui.loadUrl(ROOT+"index.html");
    }
    // Keep the same local mascot on screen until the first rendered frame.
    // The cover never waits for a timer or a network response.
    private void showCover(){
        cover=new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setBackgroundColor(BuildConfig.CAMPUS?0xfff1fbf6:0xfff0faff);
        cover.setClickable(true);
        ImageView icon=new ImageView(this);
        icon.setImageResource(R.drawable.mascot);
        cover.addView(icon,new LinearLayout.LayoutParams(dp(82),dp(82)));
        TextView title=new TextView(this);
        title.setText(R.string.app_name);
        title.setGravity(Gravity.CENTER);
        title.setTextSize(19);
        title.setTextColor(0xff1a3553);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setPadding(0,dp(12),0,0);
        cover.addView(title);
        host.addView(cover,new FrameLayout.LayoutParams(-1,-1));
    }
    private void webViewError(){
        if(cover==null||cover.getChildCount()>2)return;
        TextView error=new TextView(this);
        error.setText(R.string.webview_unavailable);
        error.setGravity(Gravity.CENTER);
        error.setTextColor(0xff355371);
        error.setTextSize(15);
        error.setPadding(dp(26),dp(20),dp(26),dp(16));
        cover.addView(error);
        Button retry=new Button(this);
        retry.setText(R.string.reload_app);
        retry.setOnClickListener(v->recreate());
        cover.addView(retry);
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);
        out.putString("school",pendingSchool);out.putString("url",pendingUrl);
        out.putBoolean("export",pendingFile!=null);
        out.putString("exportName",pendingName);
        out.putString("calendarOp",calendarOp);out.putString("calendarTable",calendarTable);
        out.putInt("calendarLead",calendarLead);out.putLong("calendarTarget",calendarTarget);
    }
    private int sp(int px){return Math.round(px/getResources().getDisplayMetrics().density);}
    private int dp(int dp){return Math.round(dp*getResources().getDisplayMetrics().density);}
    private void updateBars(boolean isDark,int color){
        dark=isDark;
        contentBarColor=color;
        if(cover!=null)return;
        host.setBackgroundColor(color);
        Window w=getWindow();
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=w.getInsetsController();
            int icons=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(dark?0:icons,icons);
        }else{
            int f=View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
            if(!dark)f|=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            w.getDecorView().setSystemUiVisibility(f);
            w.setNavigationBarColor(color);
        }
    }
    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
        @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
            Uri u=request.getUrl();
            String url=u.toString();
            if(url.startsWith(ROOT)&&"GET".equals(request.getMethod())) {
                String path=url.substring(ROOT.length());
                try{
                    InputStream in;
                    String mime;
                    if(path.matches("walls/[a-z0-9]{5,48}\\.jpg")){
                        in=new FileInputStream(Store.photo(MainActivity.this,path.substring(6,path.length()-4)));
                        mime="image/jpeg";
                    } else if(path.matches("incoming/[a-f0-9]{32}\\.pdf")){
                        in=PdfInbox.consume(MainActivity.this,path.substring(9,41));
                        mime="application/pdf";
                    } else if(path.matches("cmaps/[A-Za-z0-9_.-]+\\.bcmap")){
                        in=getAssets().open("ui/"+path);
                        mime="application/octet-stream";
                    } else if(path.matches("(index\\.html|app\\.css|app\\.js|sheet\\.js|pdf-(reader|worker|lib)\\.js|licenses\\.txt|ark\\.woff2|images/(cat|pixel|night|pink)\\.webp)")){
                        in=getAssets().open("ui/"+path);
                        mime=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":path.endsWith(".js")?"application/javascript":path.endsWith(".woff2")?"font/woff2":path.endsWith(".txt")?"text/plain":"image/webp";
                    } else throw new IOException();
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),in);
                }catch(Exception ignored){}
            }
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
        }
        @Override public void onPageFinished(WebView v,String url){
            if(!url.equals(ROOT+"index.html"))return;
            v.evaluateJavascript("!!(window.kjd && document.querySelector('.app'))",result->{
                if(v!=ui||isFinishing())return;
                if(!"true".equals(result)){webViewError();return;}
                ready=true;
                emit("insets",String.valueOf(sp(topInset)));
                deliverLaunch();
                deliverPortal();
                v.postVisualStateCallback(1,new WebView.VisualStateCallback(){
                    @Override public void onComplete(long id){
                        if(cover!=null&&v==ui){
                            host.removeView(cover);cover=null;
                            updateBars(dark,contentBarColor);
                        }
                    }
                });
            });
        }
        @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
            host.removeView(v);v.destroy();ui=null;
            if(!isFinishing())recreate();
            return true;
        }
    }
    private void toast(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
    private void emit(String event,String data){
        runOnUiThread(()->{
            if(ui!=null && ready)ui.evaluateJavascript("window.kjd && window.kjd.on("+JSONObject.quote(event)+","+JSONObject.quote(data)+");",null);
        });
    }
    private String portalResult=null;
    private void deliverPortal(){
        if(!ready||portalResult==null)return;
        emit("portal",portalResult);
        portalResult=null;
    }
    private void readLaunch(Intent intent){
        if((Intent.ACTION_VIEW.equals(intent.getAction())||Intent.ACTION_SEND.equals(intent.getAction()))
                &&"application/pdf".equalsIgnoreCase(intent.getType())){
            Uri uri=null;
            try{
                uri=Intent.ACTION_VIEW.equals(intent.getAction())?intent.getData():(Uri)intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if(uri==null&&intent.getClipData()!=null&&intent.getClipData().getItemCount()>0)
                    uri=intent.getClipData().getItemAt(0).getUri();
            }catch(Exception ignored){}
            acceptPdf(uri);
            return;
        }
        if(!("io.kejiandao.SHOW").equals(intent.getAction()))return;
        try{
            String day=intent.getStringExtra("date");
            String course=intent.getStringExtra("course");
            if(day==null || !day.matches("\\d{4}-\\d{2}-\\d{2}"))return;
            launch=new JSONObject().put("day",day).put("course",course==null?"":course.substring(0,Math.min(course.length(),48))).toString();
        }catch(Exception ignored){}
    }
    private Intent selectDocument(String mime){
        Intent it=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if("application/pdf".equals(mime))it.putExtra(DocumentsContract.EXTRA_INITIAL_URI,
            DocumentsContract.buildDocumentUri("com.android.externalstorage.documents","primary:Download"));
        return it;
    }
    private void acceptPdf(Uri uri){acceptPdf(uri,"","");}
    private void acceptPdf(Uri uri,String school,String url){
        if(uri==null||!"content".equals(uri.getScheme())){toast("请在「导入课表」中选择下载好的 PDF 文件");return;}
        IO.execute(()->{
            JSONObject result=new JSONObject();
            try(InputStream in=getContentResolver().openInputStream(uri)){
                result.put("pdf",PdfInbox.store(getApplicationContext(),in)).put("school",school).put("url",url);
            }catch(Exception e){
                try{result.put("pdfError",e instanceof PdfInbox.Invalid?e.getMessage():"无法从此应用读取文件。请先保存到下载目录，再选择本地 PDF。");}
                catch(JSONException ignored){}
            }
            runOnUiThread(()->{portalResult=result.toString();deliverPortal();});
        });
    }
    private void deliverLaunch(){
        if(ready&&!launch.isEmpty()){emit("open",launch);launch="";}
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        pendingPin=0;
        setIntent(intent);readLaunch(intent);deliverLaunch();
    }
    @Override protected void onResume(){
        super.onResume();
        if(ui!=null)ui.onResume();
        if(ready)emit("resume","");
        if(recheckAlarms){recheckAlarms=false;refresh.run();}
    }
    @Override protected void onPause(){
        if(ui!=null)ui.onPause();
        super.onPause();
    }
    @Override public void onBackPressed(){
        if(ui==null||!ready){super.onBackPressed();return;}
        ui.evaluateJavascript("Boolean(window.kjd && window.kjd.back())",value->{
            if(!"true".equals(value)&&!isFinishing())moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        if(ui!=null){host.removeView(ui);ui.removeJavascriptInterface("Island");ui.destroy();ui=null;}
        super.onDestroy();
    }
    private void openFileSave(String name,String content){
        if(content==null || content.length()>7000000 || name==null || !name.matches("[^/\\\\:]{1,90}\\.(json|ics|kjskin|csv)")){
            toast("文件太大或文件名无效");return;
        }
        if(pendingFile!=null){toast("请先完成上次保存");return;}
        pendingFile=new File(getCacheDir(),"export.tmp");
        pendingName=name;
        IO.execute(()->{
            try(FileOutputStream out=new FileOutputStream(pendingFile)){
                out.write(content.getBytes(StandardCharsets.UTF_8));
            }catch(Exception e){pendingFile=null;exportResult("error",name,"","存储空间不足，请清理后重试");return;}
            runOnUiThread(()->{
                String type=name.endsWith(".ics")?"text/calendar":name.endsWith(".json")?"application/json":name.endsWith(".csv")?"text/csv":"application/octet-stream";
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,name);
                try{startActivityForResult(intent,EXPORT);}
                catch(Exception e){pendingFile.delete();pendingFile=null;exportResult("error",name,"","未找到文件保存工具");}
            });
        });
    }
    private void exportResult(String state,String name,String folder,String description){
        try{
            String value=new JSONObject().put("state",state).put("name",name).put("folder",folder)
                .put("calendar",pendingName.endsWith(".ics")).put("message",description).toString();
            emit("export",value);
        }catch(JSONException ignored){}
        if(!"cancel".equals(state))emit("toast",description);
    }
    private String displayName(Uri target,String fallback){
        try(Cursor q=getContentResolver().query(target,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(q!=null&&q.moveToFirst()&&!q.isNull(0))return q.getString(0);
        }catch(Exception ignored){}
        return fallback;
    }
    private String folder(Uri target){
        try{
            String id=DocumentsContract.getDocumentId(target);
            if(id.startsWith("primary:")||id.startsWith("raw:/storage/emulated/0/")){
                String path=id.replaceFirst("^(primary:|raw:/storage/emulated/0/)","");
                int split=path.lastIndexOf('/');
                String directory=split>0?path.substring(0,split).replaceFirst("^Download(?=/|$)","下载"):"";
                return directory.isEmpty()?"手机存储":"手机存储 / "+directory.replace("/"," / ");
            }
            if("com.android.providers.downloads.documents".equals(target.getAuthority()))return "下载";
        }catch(Exception ignored){}
        return "你在保存时选择的文件夹";
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        boolean ok=result==RESULT_OK && data!=null;
        if(request==PICK && chooser!=null){
            Uri u=ok?data.getData():null;
            chooser.onReceiveValue(u!=null && "content".equals(u.getScheme())?new Uri[]{u}:null);
            chooser=null;
        }else if(request==EXPORT && pendingFile!=null){
            File file=pendingFile;
            Uri target=ok?data.getData():null;
            IO.execute(()->{
                try{
                    if(target==null||!"content".equals(target.getScheme())){exportResult("cancel",pendingName,"","已取消，未保存文件。");return;}
                    try(InputStream in=new FileInputStream(file);OutputStream out=getContentResolver().openOutputStream(target,"wt")){
                        byte[] buffer=new byte[8192];int n;
                        while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
                    }
                    if(pendingName.endsWith(".ics"))calendarFile=target;
                    String savedName=displayName(target,pendingName);
                    exportResult("saved",savedName,folder(target),"已保存 "+savedName);
                }catch(Exception e){exportResult("error",pendingName,"","没有保存成功，请检查存储空间后重试。");}
                finally{file.delete();pendingFile=null;}
            });
        }else if(request==SCHOOL_FILE){
            if(ok)acceptPdf(data.getData(),pendingSchool,pendingUrl);
            else{portalResult="{\"chooseFile\":true}";deliverPortal();}
        }else if(request==PORTAL && ok){
            try{
                if(data.getBooleanExtra("chooseFile",false)){
                    try{startActivityForResult(selectDocument("application/pdf"),SCHOOL_FILE);}
                    catch(Exception e){portalResult="{\"chooseFile\":true}";deliverPortal();}
                    return;
                }
                String token=data.getStringExtra("pdf");
                if(token!=null&&token.matches("[a-f0-9]{32}")){
                    portalResult=new JSONObject().put("school",pendingSchool).put("url",pendingUrl).put("pdf",token).toString();
                    deliverPortal();return;
                }
                String courseData=data.getStringExtra("result");
                if(courseData==null||courseData.length()>122000)throw new IllegalArgumentException();
                JSONObject response=new JSONObject(courseData);
                response.put("school",pendingSchool).put("url",pendingUrl);
                portalResult=response.toString();
                deliverPortal();
            }catch(Exception e){toast("课表读取失败，请重试");}
        }
    }
    private boolean canNotify(){
        NotificationManager nm=getSystemService(NotificationManager.class);
        NotificationChannel channel=nm.getNotificationChannel(RefreshReceiver.CHANNEL);
        return nm.areNotificationsEnabled() && (channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE)
            && (Build.VERSION.SDK_INT<33||checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code==NOTIFY)emit("notify",canNotify()?"yes":"no");
        if(code==CALENDAR){
            if(canCalendar()&&!calendarOp.isEmpty())runCalendar();
            else calendarDone(CalendarSync.message("denied","没有获得日历读写权限。可在手机设置中允许，或改用下方的 .ics 文件。"));
        }
    }
    private boolean canCalendar(){
        return checkSelfPermission(Manifest.permission.READ_CALENDAR)==PackageManager.PERMISSION_GRANTED
            &&checkSelfPermission(Manifest.permission.WRITE_CALENDAR)==PackageManager.PERMISSION_GRANTED;
    }
    private void calendarDone(JSONObject result){
        runOnUiThread(()->{
            calendarBusy=false;
            try{result.put("table",calendarTable);}catch(Exception ignored){}
            calendarOp="";
            emit("calendar",result.toString());
        });
    }
    private void runCalendar(){
        String op=calendarOp,table=calendarTable;
        int lead=calendarLead;long target=calendarTarget;
        IO.execute(()->{
            try{
                CalendarSync sync=new CalendarSync(getApplicationContext(),table);
                calendarDone(sync.execute(op,lead,target));
            }catch(Exception e){
                if(BuildConfig.DEBUG)android.util.Log.w("KjdCalendar","Provider operation failed: "+e.getClass().getSimpleName());
                calendarDone(CalendarSync.message(canCalendar()?"error":"denied",
                    "系统日历没有完成操作。请确认手机日历已启用且允许读写，检查日历后再重试。"));
            }
        });
    }
    private void requestCalendar(String op,String table,int lead,long target){
        if(calendarBusy){toast("正在处理日历，请稍候");return;}
        if(!"write".equals(op)&&!"remove".equals(op)&&!"list".equals(op))return;
        Store data=Store.read(this);
        calendarTable=table;
        if(data==null||!data.id.equals(table)||(data.demo&&"write".equals(op))){
            calendarDone(CalendarSync.message("demo","请先导入并切换到自己的课表。"));return;
        }
        calendarBusy=true;calendarOp=op;calendarLead=lead;calendarTarget=target;
        if(canCalendar())runCalendar();
        else try{requestPermissions(new String[]{Manifest.permission.READ_CALENDAR,Manifest.permission.WRITE_CALENDAR},CALENDAR);}
        catch(Exception e){calendarDone(CalendarSync.message("denied","请在系统设置中允许日历权限。"));}
    }
    private void handoff(String which,String id,String date,int before){
        Store s=Store.read(this);
        Store.Meeting m=s==null?null:s.find(id,date);
        if(m==null){toast("找不到这节课，请重新选择");return;}
        try{
            if("calendar".equals(which)){
                Intent cal=new Intent(Intent.ACTION_INSERT,CalendarContract.Events.CONTENT_URI)
                    .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,m.time(false))
                    .putExtra(CalendarContract.EXTRA_EVENT_END_TIME,m.time(true))
                    .putExtra(CalendarContract.Events.TITLE,m.name)
                    .putExtra(CalendarContract.Events.EVENT_LOCATION,m.room)
                    .putExtra(CalendarContract.Events.DESCRIPTION,m.teacher);
                startActivity(cal);
            }else if("clock".equals(which)){
                long at=m.time(false)-Math.max(0,Math.min(120,before))*60000L;
                long diff=at-System.currentTimeMillis();
                if(diff<=0 || diff>=86400000L){toast("系统闹钟只适合未来 24 小时内的课程");return;}
                ZonedDateTime alarm=Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault());
                startActivity(new Intent(AlarmClock.ACTION_SET_ALARM)
                    .putExtra(AlarmClock.EXTRA_HOUR,alarm.getHour()).putExtra(AlarmClock.EXTRA_MINUTES,alarm.getMinute())
                    .putExtra(AlarmClock.EXTRA_MESSAGE,m.name+" "+m.room).putExtra(AlarmClock.EXTRA_SKIP_UI,false));
            }
        }catch(Exception e){toast("calendar".equals(which)?"没有可用的日历，请使用日历文件导出":"手机没有提供可用的闹钟接口");}
    }
    // Exposed only to the network-disabled, bundled app origin. The school
    // WebView is in a separate Activity and has no JavaScript interfaces.
    public final class LocalApi {
        @JavascriptInterface public String state(){return Store.load(MainActivity.this);}
        @JavascriptInterface public boolean campus(){return BuildConfig.CAMPUS;}
        @JavascriptInterface public int inset(){return sp(topInset);}
        @JavascriptInterface public boolean persist(String value){
            if(!Store.write(MainActivity.this,value))return false;
            handler.removeCallbacks(refresh);handler.postDelayed(refresh,180);
            return true;
        }
        @JavascriptInterface public void systemBars(boolean dark,String bg){
            try{int color=Color.parseColor(bg);runOnUiThread(()->updateBars(dark,color));}catch(Exception ignored){}
        }
        @JavascriptInterface public void portal(String school,String url,int weeks){
            if(!PortalActivity.validUrl(url) || school==null || school.length()>60){toast("请使用学校的 HTTPS 地址");return;}
            runOnUiThread(()->{
                pendingSchool=school;pendingUrl=url;
                try{startActivityForResult(new Intent(MainActivity.this,PortalActivity.class).putExtra("url",url).putExtra("school",school).putExtra("weeks",weeks),PORTAL);}
                catch(Exception e){toast("教务浏览器启动失败，请检查系统 WebView");}
            });
        }
        @JavascriptInterface public boolean writePhoto(String id,String base64){
            if(base64==null || base64.length()>3900000)return false;
            try{
                byte[] bytes=Base64.decode(base64,Base64.DEFAULT);
                BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);
                if(o.outWidth<1||o.outHeight<1||o.outWidth>2000||o.outHeight>2000||!"image/jpeg".equals(o.outMimeType))return false;
                AtomicFile f=new AtomicFile(Store.photo(MainActivity.this,id));
                FileOutputStream stream=f.startWrite();
                try{stream.write(bytes);f.finishWrite(stream);}catch(Exception e){f.failWrite(stream);return false;}
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public String readPhoto(String id){
            try{return Base64.encodeToString(new AtomicFile(Store.photo(MainActivity.this,id)).readFully(),Base64.NO_WRAP);}
            catch(Exception e){return "";}
        }
        @JavascriptInterface public void removePhoto(String id){
            try{new AtomicFile(Store.photo(MainActivity.this,id)).delete();}catch(Exception ignored){}
        }
        @JavascriptInterface public void exportFile(String name,String content){runOnUiThread(()->openFileSave(name,content));}
        @JavascriptInterface public String calendarInfo(String table){return CalendarSync.info(MainActivity.this,table);}
        @JavascriptInterface public void calendarSync(String op,String table,int lead,long target){
            runOnUiThread(()->requestCalendar(op,table,lead,target));
        }
        @JavascriptInterface public void appSettings(){runOnUiThread(()->{
            try{startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}
            catch(Exception e){toast("请在系统设置的应用管理中查看权限");}
        });}
        @JavascriptInterface public void openCalendar(long time){runOnUiThread(()->{
            Uri.Builder builder=CalendarContract.CONTENT_URI.buildUpon().appendPath("time");
            ContentUris.appendId(builder,time>0?time:System.currentTimeMillis());
            try{startActivity(new Intent(Intent.ACTION_VIEW,builder.build()));}
            catch(Exception e){
                try{startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,Intent.CATEGORY_APP_CALENDAR));}
                catch(Exception ignored){toast("请在手机日历的日程视图中查看");}
            }
        });}
        @JavascriptInterface public void viewCalendarFile(){runOnUiThread(()->{
            if(calendarFile==null){toast("请先保存 .ics 文件");return;}
            Intent open=new Intent(Intent.ACTION_VIEW).setDataAndType(calendarFile,"text/calendar")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try{startActivity(open);}
            catch(Exception e){toast("系统没有提供打开 .ics 的应用，请选择直接写入日历");}
        });}
        @JavascriptInterface public String widgetStatus(){
            JSONObject status=new JSONObject();
            try{
                status.put("brand",Build.MANUFACTURER+" "+Build.BRAND);
                status.put("ids",new JSONArray(TodayWidget.ids(MainActivity.this)));
                status.put("supported",AppWidgetManager.getInstance(MainActivity.this).isRequestPinAppWidgetSupported());
            }catch(Exception ignored){}
            return status.toString();
        }
        private void goHome(){
            try{startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));}
            catch(Exception e){moveTaskToBack(true);}
        }
        @JavascriptInterface public void home(){runOnUiThread(this::goHome);}
        @JavascriptInterface public void showPinnedWidget(){
            // The UI has already observed a new bound widget ID. Allow the
            // system dialog to finish before checking the success callback.
            runOnUiThread(()->{
                long request=pendingPin;
                if(request==0)return;
                handler.postDelayed(()->{
                    if(request!=pendingPin)return;
                    pendingPin=0;
                    if(!isFinishing()&&!isDestroyed()&&hasWindowFocus()&&TodayWidget.justConfirmed(request))goHome();
                },450);
            });
        }
        @JavascriptInterface public void refreshWidgets(){
            IO.execute(()->TodayWidget.refresh(getApplicationContext()));
        }
        @JavascriptInterface public void pinWidget(){
            // WebView calls this bridge off the UI thread. A preview failure
            // must not prevent the normal Android pin request.
            Bundle extras;
            try{extras=TodayWidget.pinPreview(getApplicationContext());}
            catch(RuntimeException ignored){extras=null;}
            final Bundle preview=extras;
            runOnUiThread(()->requestWidget(preview));
        }
        private void requestWidget(Bundle preview){
            if(isFinishing()||isDestroyed())return;
            boolean requested=false;
            try{
                AppWidgetManager wm=AppWidgetManager.getInstance(MainActivity.this);
                ComponentName provider=new ComponentName(MainActivity.this,TodayWidget.class);
                if(wm.isRequestPinAppWidgetSupported()){
                    pendingPin=SystemClock.elapsedRealtime();
                    try{requested=wm.requestPinAppWidget(provider,preview,TodayWidget.pinResult(MainActivity.this,pendingPin));}
                    catch(IllegalArgumentException e){requested=wm.requestPinAppWidget(provider,null,null);}
                }
            }catch(Exception ignored){}
            // "true" means a request was sent. Only a newly bound widget ID
            // establishes success. Some launchers never show a pin dialog.
            if(!requested)pendingPin=0;
            emit("pin",requested?"requested":"manual");
        }
        @JavascriptInterface public boolean notifications(){return canNotify();}
        @JavascriptInterface public String alarmCapability(){
            if(Build.VERSION.SDK_INT<31)return "standard";
            return getSystemService(AlarmManager.class).canScheduleExactAlarms()?"granted":"optional";
        }
        @JavascriptInterface public void alarmSettings(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT<31)return;
            try{
                recheckAlarms=true;
                startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
            }catch(Exception e){toast("请在系统设置的特殊应用权限中查找「闹钟和提醒」");}
        });}
        @JavascriptInterface public void requestNotify(){runOnUiThread(()->{
            if(canNotify()){emit("notify","yes");return;}
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);
            else emit("notify","no");
        });}
        @JavascriptInterface public void notificationSettings(){runOnUiThread(()->{
            try{recheckAlarms=true;startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
            catch(Exception e){toast("请前往系统设置开启通知");}
        });}
        @JavascriptInterface public void testNotify(){runOnUiThread(()->RefreshReceiver.test(MainActivity.this));}
        @JavascriptInterface public void scheduleIntent(String type,String id,String date,int before){
            runOnUiThread(()->handoff(type,id,date,before));
        }
        @JavascriptInterface public void copy(String text){
            if(text!=null&&text.length()<=5000)runOnUiThread(()->getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("课间岛",text)));
        }
        @JavascriptInterface public void tap(){runOnUiThread(()->host.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP));}
    }
}
