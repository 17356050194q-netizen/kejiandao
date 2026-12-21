package io.kejiandao.timetable;

import android.content.Context;
import java.io.*;
import java.util.UUID;
import java.nio.charset.StandardCharsets;

// One-use, app-private handoff between :school and the network-disabled UI.
// Never pass full files through an Intent. Android/Binder transactions are small.
final class PdfInbox {
    static final int LIMIT=10*1024*1024;
    static final class Invalid extends IOException {
        Invalid(String message){super(message);}
    }
    private static File file(Context context,String token) throws IOException {
        if(token==null||!token.matches("[a-f0-9]{32}"))throw new IOException();
        return new File(context.getCacheDir(),"course-"+token+".pdf");
    }
    static void expire(Context context){
        File[] files=context.getCacheDir().listFiles();
        if(files!=null)for(File f:files){
            if(f.getName().matches("course-[a-f0-9]{32}\\.pdf")&&System.currentTimeMillis()-f.lastModified()>600000L)f.delete();
        }
    }
    static String store(Context context,InputStream in)throws IOException {
        if(in==null)throw new Invalid("文件无法读取，请下载到手机后重试。");
        expire(context);
        String token=UUID.randomUUID().toString().replace("-","");
        File file=file(context,token);
        try{
            try(OutputStream out=new BufferedOutputStream(new FileOutputStream(file))){
                int total=0,n;
                byte[] buf=new byte[16384];
                ByteArrayOutputStream header=new ByteArrayOutputStream(1024);
                while((n=in.read(buf))!=-1){
                    if(total<LIMIT && n>0){
                        if(total<1024)header.write(buf,0,Math.min(1024-total,n));
                        total+=n;
                        if(total>LIMIT)throw new Invalid("课表超过 10 MB，请只输出一个学期。");
                        out.write(buf,0,n);
                    }else if(n>0)throw new Invalid("课表超过 10 MB，请只输出一个学期。");
                }
                if(!new String(header.toByteArray(),StandardCharsets.ISO_8859_1).contains("%PDF-"))
                    throw new Invalid("文件没有 PDF 文件头。请重新选择学校输出的 PDF。");
            }
            return token;
        }catch(IOException|RuntimeException e){file.delete();throw e;}
    }
    static InputStream consume(Context context,String token)throws IOException {
        File f=file(context,token);
        if(f.length()<5||f.length()>LIMIT||System.currentTimeMillis()-f.lastModified()>600000L){
            f.delete();throw new IOException();
        }
        FileInputStream in=new FileInputStream(f);
        // Linux keeps the open descriptor alive. A second request cannot use it.
        if(!f.delete()){in.close();throw new IOException();}
        return in;
    }
    private PdfInbox(){}
}
