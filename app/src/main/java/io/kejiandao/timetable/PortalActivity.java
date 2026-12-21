package io.kejiandao.timetable;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.*;
import android.text.TextUtils;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

// Opened only by a user action. It never shares a Java bridge, passwords,
// browser history or cookie storage with the offline schedule screen.
public final class PortalActivity extends Activity {
    private static final int NAVY=0xff1a3048,BLUE=0xff226bce,MUTED=0xff5c7185;
    private static final String EHALL="https://ehall.ncpu.edu.cn/";
    private static final String DIRECT="https://jwxt.ncpu.edu.cn:8088/jwglxt/xtgl/login_slogin.html";
    private static boolean suffixSet;
    private WebView web;
    private TextView domain,mode,extract,hint,error,pdfAction,stateTitle,retry,alternate;
    private PortalPdf pdf;
    private boolean downloading=false,connecting=false,ready=false,sessionReady=false;
    private ScrollView statusPanel;
    private ProgressBar progress,spinner;
    private String entrance, mobileUA, script,school,selectedEntry;
    private boolean desktop=false,failed=false,exiting=false,extracting=false;
    private int operation=0;
    private long entryAttempt=0;

    static boolean validUrl(String raw){
        if(raw==null || raw.length()>3000 || raw.contains("\\") || raw.matches(".*[\\p{Cntrl}\\s].*"))return false;
        try{
            java.net.URI uri=new java.net.URI(raw);
            String host=uri.getHost();
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getUserInfo()==null &&
                host!=null && host.contains(".") && !host.toLowerCase(java.util.Locale.ROOT).endsWith(".local") && host.matches(".*[A-Za-z].*");
        }catch(Exception e){return false;}
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private LinearLayout linear(int orientation){
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(orientation);layout.setGravity(Gravity.CENTER_VERTICAL);return layout;
    }
    private TextView txt(String text,int sp,int color,boolean bold){
        TextView t=new TextView(this);t.setText(text);t.setTextColor(color);t.setTextSize(sp);t.setGravity(Gravity.CENTER_VERTICAL);
        if(bold)t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }
    private TextView action(String name,View.OnClickListener click){
        TextView t=txt(name,14,BLUE,true);t.setGravity(Gravity.CENTER);
        t.setPadding(dp(10),0,dp(10),0);t.setMinHeight(dp(46));t.setMinWidth(dp(44));
        t.setBackgroundResource(android.R.drawable.list_selector_background);
        t.setOnClickListener(click);return t;
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        entrance=getIntent().getStringExtra("url");school=getIntent().getStringExtra("school");
        if(!validUrl(entrance)){finish();return;}
        if(Build.VERSION.SDK_INT>=28 && !suffixSet){
            WebView.setDataDirectorySuffix("portal");suffixSet=true;
        }
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE,WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setStatusBarColor(Color.WHITE);
        LinearLayout root=linear(LinearLayout.VERTICAL);root.setBackgroundColor(Color.WHITE);
        setContentView(root);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(b.left,b.top,b.right,b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        LinearLayout nav=linear(LinearLayout.HORIZONTAL);
        nav.addView(action("关闭",v->closeSession()));
        domain=txt("",13,NAVY,true);
        domain.setSingleLine();domain.setEllipsize(TextUtils.TruncateAt.MIDDLE);
        domain.setOnClickListener(v->new AlertDialog.Builder(this).setTitle("当前连接的学校网站").setMessage(domain.getText()+"\n\n请核对域名后再登录。课间岛不会要求你提供账号或密码。").setPositiveButton("知道了",null).show());
        nav.addView(domain,new LinearLayout.LayoutParams(0,-2,1));
        mode=action("电脑版",v->toggleDesktop());
        nav.addView(mode);
        nav.addView(action("刷新",v->refresh()));
        root.addView(nav,new LinearLayout.LayoutParams(-1,dp(48)));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);root.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
        FrameLayout center=new FrameLayout(this);
        web=new WebView(this);
        center.addView(web,new FrameLayout.LayoutParams(-1,-1));
        root.addView(center,new LinearLayout.LayoutParams(-1,0,1));
        statusPanel=new ScrollView(this);
        statusPanel.setFillViewport(true);statusPanel.setClickable(true);
        statusPanel.setBackgroundColor(0xfff6f9fc);
        LinearLayout info=linear(LinearLayout.VERTICAL);
        info.setGravity(Gravity.CENTER);info.setPadding(dp(26),dp(16),dp(26),dp(16));
        statusPanel.addView(info,new ScrollView.LayoutParams(-1,-2));
        spinner=new ProgressBar(this);
        spinner.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(BLUE));
        info.addView(spinner,new LinearLayout.LayoutParams(dp(34),dp(34)));
        stateTitle=txt("",19,NAVY,true);stateTitle.setGravity(Gravity.CENTER);
        stateTitle.setPadding(0,dp(14),0,dp(7));info.addView(stateTitle);
        error=txt("",14,MUTED,false);error.setGravity(Gravity.CENTER);error.setLineSpacing(dp(4),1);
        error.setPadding(0,0,0,dp(10));info.addView(error);
        retry=action("重新加载",v->refresh());info.addView(retry);
        if("南昌工学院".equals(school)){
            alternate=action("",v->openEntry(otherEntry()));info.addView(alternate);
        }
        info.addView(action("关闭并选本地 PDF",v->chooseFile()));
        info.addView(action("返回导入页",v->closeSession()));
        center.addView(statusPanel,new FrameLayout.LayoutParams(-1,-1));
        hint=txt("在学校官网自行登录，打开本学期的个人课表。",13,MUTED,false);
        hint.setGravity(Gravity.CENTER);
        hint.setPadding(dp(15),dp(10),dp(15),dp(7));
        root.addView(hint,new LinearLayout.LayoutParams(-1,-2));
        LinearLayout tools=linear(LinearLayout.HORIZONTAL);tools.setPadding(dp(8),0,dp(14),dp(10));
        tools.addView(action("后退",v->onBackPressed()));
        tools.addView(action("教程",v->help()));
        pdfAction=action("导入 PDF",v->{if(!failed&&!extracting&&!downloading&&pdf!=null)pdf.request();});
        pdfAction.setEnabled(false);
        tools.addView(pdfAction);
        extract=action("提取当前课表",v->extract());
        GradientDrawable pill=new GradientDrawable();pill.setColor(BLUE);pill.setCornerRadius(dp(15));
        extract.setBackground(pill);extract.setTextColor(Color.WHITE);
        tools.addView(extract,new LinearLayout.LayoutParams(0,dp(48),1));root.addView(tools);
        showConnecting(entrance);
        try(InputStream in=getAssets().open("extract.js");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))>0)out.write(buf,0,n);
            int weeks=Math.max(1,Math.min(40,getIntent().getIntExtra("weeks",20)));
            script=out.toString("UTF-8").trim()+"("+weeks+")";
        }catch(Exception e){showError("未找到课表解析工具，请重新安装应用。");return;}
        try(InputStream in=getAssets().open("portal-pdf.js");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))>0)out.write(buf,0,n);
            pdf=new PortalPdf(web,out.toString("UTF-8"),new PortalPdf.Listener(){
                @Override public void onProgress(boolean working,String message){
                    if(exiting)return;
                    downloading=working;busy(false);
                    hint.setText(message);
                }
                @Override public void onFile(String token){
                    if(exiting)return;
                    setResult(RESULT_OK,new Intent().putExtra("pdf",token));
                    closeSession();
                }
            });
        }catch(Exception e){showError("无法启动 PDF 读取，请使用本地文件导入。");return;}
        configureBrowser();
        WebStorage.getInstance().deleteAllData();
        CookieManager cm=CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web,false);
        cm.removeAllCookies(ok->{
            sessionReady=true;
            if(!exiting&&!isFinishing()&&connecting)web.loadUrl(selectedEntry);
        });
    }
    private String otherEntry(){
        if(!"南昌工学院".equals(school))return entrance;
        String host=Uri.parse(selectedEntry).getHost();
        return "jwxt.ncpu.edu.cn".equalsIgnoreCase(host)?EHALL:DIRECT;
    }
    private void setDomain(String url){
        Uri u=Uri.parse(url);
        domain.setText(getString(R.string.domain_format,u.getHost(),u.getPort()>0?":"+u.getPort():""));
    }
    private void chooseFile(){
        setResult(RESULT_OK,new Intent().putExtra("chooseFile",true));
        closeSession();
    }
    private void openEntry(String url){
        if(exiting||web==null||!validUrl(url))return;
        web.stopLoading();
        showConnecting(url);
        if(sessionReady)web.loadUrl(url);
    }
    private void refresh(){
        if(exiting||web==null)return;
        if(connecting||failed||!validUrl(web.getUrl()))openEntry(selectedEntry);
        else web.reload();
    }
    // DNS and connection setup may take place before WebView calls
    // onPageStarted. Show the host, alternatives and local-file exit now.
    private void showConnecting(String target){
        operation++;
        if(pdf!=null)pdf.stop();
        selectedEntry=target;
        connecting=true;ready=false;failed=false;downloading=false;
        setDomain(target);busy(false);
        statusPanel.setVisibility(View.VISIBLE);statusPanel.scrollTo(0,0);
        spinner.setVisibility(View.VISIBLE);retry.setVisibility(View.GONE);
        stateTitle.setText(R.string.portal_loading);
        error.setText(R.string.portal_wait);hint.setText(R.string.portal_idle);
        if(alternate!=null)alternate.setText(EHALL.equals(otherEntry())?R.string.portal_switch_campus:R.string.portal_switch_direct);
        long id=++entryAttempt;
        web.postDelayed(()->{
            if(!exiting&&connecting&&id==entryAttempt){
                error.setText(R.string.portal_slow);retry.setVisibility(View.VISIBLE);
            }
        },8000);
    }
    private void pageVisible(WebView v,String url){
        if(failed||exiting||web!=v||!validUrl(url)||!url.equals(v.getUrl()))return;
        if(!ready){
            connecting=false;ready=true;
            statusPanel.setVisibility(View.GONE);
            setDomain(url);busy(false);
            hint.setText(R.string.portal_ready);
        }
        if(pdf!=null)pdf.start();
    }
    private void help(){
        new AlertDialog.Builder(this).setTitle("在学校网页导入课表")
            .setMessage("1  核对顶部域名，在学校网站自行登录。进入「个人课表查询」。\n\n2  选对学年和学期，选择全部周次，点「查询」。确认能看见课名、星期和节次。\n\n3  点网页「输出PDF」或底部「导入 PDF」。学校弹出选项时选课表，再确认导出。拿到文件后会自动进入核对页。\n\n4  也可以切到「表格」或「列表」，点「提取当前课表」。手机页面不完整时，试试上面的「电脑版」。\n\n5  若学校限制下载，在系统浏览器保存后，回到导入页选择「导入本地 PDF 课表」。")
            .setPositiveButton("继续操作",null)
            .setNeutralButton("南昌工学院".equals(school)?(EHALL.equals(otherEntry())?"智慧校园":"教务系统"):"回学校入口",
                (d,b)->openEntry(otherEntry()))
            .setNegativeButton("关闭并选文件",(d,b)->chooseFile()).show();
    }
    private void configureBrowser(){
        WebSettings cfg=web.getSettings();
        cfg.setJavaScriptEnabled(true);
        cfg.setDomStorageEnabled(true);
        cfg.setAllowFileAccess(false);
        cfg.setAllowContentAccess(false);
        cfg.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        cfg.setCacheMode(WebSettings.LOAD_NO_CACHE);
        cfg.setGeolocationEnabled(false);
        cfg.setSaveFormData(false);
        cfg.setSavePassword(false);
        cfg.setBuiltInZoomControls(true);
        cfg.setDisplayZoomControls(false);
        cfg.setUseWideViewPort(true);
        cfg.setLoadWithOverviewMode(true);
        cfg.setJavaScriptCanOpenWindowsAutomatically(false);
        cfg.setSupportMultipleWindows(false);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        mobileUA=cfg.getUserAgentString();
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int p){
                progress.setProgress(p);
                progress.setVisibility(p>=100?View.INVISIBLE:View.VISIBLE);
            }
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                String path=req.getUrl().toString();
                if(path.startsWith("blob:https://")){pdf.download(path,-1);return true;}
                if(validUrl(path))return false;
                if(req.isForMainFrame())showError("此入口尝试打开非 HTTPS 地址或外部应用。请改用学校的安全入口或文件导入。");
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,Bitmap icon){
                if(exiting)return;
                operation++;pdf.stop();downloading=false;ready=false;busy(false);
                if(!validUrl(url)){v.stopLoading();showError("网站地址无效，请返回学校入口。");return;}
                failed=false;
                setDomain(url);
                if(!connecting)statusPanel.setVisibility(View.GONE);
            }
            @Override public void onPageCommitVisible(WebView v,String url){
                pageVisible(v,url);
            }
            @Override public void onPageFinished(WebView v,String url){
                pageVisible(v,url);
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError err){
                if(!req.isForMainFrame()||exiting)return;
                if(err.getErrorCode()==WebViewClient.ERROR_HOST_LOOKUP)
                    showError("没有找到学校网址。请检查网络和域名，连接校园网后重试，或换一个学校入口。");
                else if(err.getErrorCode()==WebViewClient.ERROR_TIMEOUT)
                    showError("连接学校超时。请检查校园网，或换一个学校入口。");
                else showError("学校页面暂时无法访问。部分教务系统需要连接校园网，或从统一身份认证入口进入。");
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse response){
                if(req.isForMainFrame()&&response.getStatusCode()>=400)
                    showError("学校服务器返回 "+response.getStatusCode()+"。请稍后重试或切换学校入口。");
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,SslError e){
                h.cancel();
                if(e.getUrl()!=null && e.getUrl().equals(v.getUrl()))showError("学校网站的安全证书未通过验证，已停止连接。请使用其他官方入口。");
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){
                pdf.close();
                ((ViewGroup)v.getParent()).removeView(v);v.destroy();web=null;
                Toast.makeText(PortalActivity.this,"页面未能继续加载，已返回导入页",Toast.LENGTH_LONG).show();
                finish();return true;
            }
        });
        web.setDownloadListener((url,agent,disposition,mime,len)->{
            if(exiting||url==null)return;
            String type=mime==null?"":mime.toLowerCase(java.util.Locale.ROOT);
            String title=disposition==null?"":disposition.toLowerCase(java.util.Locale.ROOT);
            if(type.contains("pdf")||title.contains(".pdf")||url.toLowerCase(java.util.Locale.ROOT).contains(".pdf")
                ||url.startsWith("blob:https://")||type.contains("octet-stream")||type.contains("download")){
                failed=false;connecting=false;ready=true;statusPanel.setVisibility(View.GONE);
                pdf.download(url,len);
            }else hint.setText(R.string.portal_other_file);
        });
    }
    private void toggleDesktop(){
        desktop=!desktop;
        mode.setText(desktop?R.string.portal_mobile:R.string.portal_desktop);
        web.getSettings().setUserAgentString(desktop?mobileUA.replaceAll("\\(Linux;[^)]*\\)","(X11; Linux x86_64)").replace(" Mobile "," "):mobileUA);
        refresh();
    }
    private void busy(boolean b){
        extracting=b;
        boolean enabled=ready&&!b&&!failed&&!downloading;
        extract.setEnabled(enabled);extract.setAlpha(enabled?1f:.55f);
        extract.setText(b?R.string.portal_reading:R.string.portal_extract);
        pdfAction.setEnabled(enabled);pdfAction.setAlpha(enabled?1f:.55f);
        pdfAction.setText(downloading?R.string.portal_receiving:R.string.portal_pdf);
    }
    private void showError(String message){
        if(exiting)return;
        operation++;if(pdf!=null)pdf.stop();
        failed=true;ready=false;connecting=false;downloading=false;busy(false);
        spinner.setVisibility(View.GONE);retry.setVisibility(View.VISIBLE);
        stateTitle.setText(R.string.portal_failed);hint.setText(R.string.portal_idle);
        error.setText(message);statusPanel.setVisibility(View.VISIBLE);progress.setVisibility(View.INVISIBLE);
    }
    private void extract(){
        if(!ready||extracting || downloading || failed || !validUrl(web.getUrl()))return;
        busy(true);
        final int id=++operation;
        web.postDelayed(()->{
            if(id==operation&&extracting&&!exiting){operation++;busy(false);hint.setText(R.string.extraction_timeout);}
        },10000);
        web.evaluateJavascript(script,raw->{
            if(id!=operation||exiting)return;
            busy(false);
            try{
                Object value=new JSONTokener(raw).nextValue();
                if(!(value instanceof String) || ((String)value).length()>122000)throw new JSONException("invalid");
                JSONObject obj=new JSONObject((String)value);
                if(obj.has("error")){String msg=obj.getString("error");hint.setText(msg.substring(0,Math.min(msg.length(),100)));return;}
                JSONArray courses=obj.getJSONArray("courses");
                if(courses.length()==0||courses.length()>600)throw new JSONException("empty");
                setResult(RESULT_OK,new Intent().putExtra("result",obj.toString()));
                closeSession();
            }catch(Exception e){hint.setText("暂时无法识别。请确认已打开个人课表，或改用文件导入。");}
        });
    }
    private void closeSession(){
        if(exiting)return;
        exiting=true;
        if(pdf!=null)pdf.close();
        operation++;
        if(web!=null)web.stopLoading();
        CookieManager.getInstance().removeAllCookies(null);
        WebStorage.getInstance().deleteAllData();
        finish();
    }
    @Override public void onBackPressed(){
        if(web!=null&&web.canGoBack()){statusPanel.setVisibility(View.GONE);web.goBack();}
        else closeSession();
    }
    @Override protected void onPause(){
        if(pdf!=null)pdf.pause(true);
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();
        if(pdf!=null)pdf.pause(false);
    }
    @Override protected void onDestroy(){
        exiting=true;
        if(pdf!=null)pdf.close();
        if(web!=null){
            web.stopLoading();web.clearHistory();web.clearCache(true);web.clearFormData();
            ((ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;
        }
        CookieManager.getInstance().removeAllCookies(null);
        WebStorage.getInstance().deleteAllData();
        super.onDestroy();
    }
}
