package local.beam.remote;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Accept only the exact Beam LAN or hosted pairing format, never arbitrary navigation.
final class BeamQr {
    static final Pattern SERVER=Pattern.compile("^(?:http://)?(\\d{1,3}(?:\\.\\d{1,3}){3})(?::(\\d{1,5}))?/?$");
    static String localUrl(String value){
        if(value==null||value.length()>64)return null;
        Matcher m=SERVER.matcher(value.trim());if(!m.matches())return null;
        String[] p=m.group(1).split("\\.");
        int[] ip=new int[4];
        for(int i=0;i<4;i++){
            if(p[i].length()>1 && p[i].startsWith("0"))return null;
            ip[i]=Integer.parseInt(p[i]);if(ip[i]>255)return null;
        }
        if(!(ip[0]==10||ip[0]==192&&ip[1]==168||ip[0]==172&&ip[1]>=16&&ip[1]<=31))return null;
        int port=m.group(2)==null?43880:Integer.parseInt(m.group(2));
        if(port<1024||port>65535)return null;
        return "http://"+m.group(1)+":"+port+"/";
    }
    static final String WEB="https://beam-yt-remote.pgt1906.chatgpt.site/remote";
    static String target(String raw){
        if(raw!=null&&raw.startsWith(WEB+"#")&&raw.length()==WEB.length()+66
            &&raw.substring(WEB.length()+1).matches("[0-9a-f]{32}[.][0-9a-f]{32}"))return WEB;
        if(raw==null||raw.length()>110)return null;
        int i=raw.indexOf("#pair=");
        if(i<0||!raw.substring(i+6).matches("[0-9a-f]{48}"))return null;
        String prefix=raw.substring(0,i);
        return prefix.equals(localUrl(prefix))?prefix:null;
    }
    static String read(byte[] data,int w,int h){
        if(data==null||w<=0||h<=0||data.length<w*h)return null;
        int side=Math.min(w,h);
        PlanarYUVLuminanceSource src=new PlanarYUVLuminanceSource(data,w,h,(w-side)/2,(h-side)/2,side,side,false);
        try{return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(src))).getText();}
        catch(ReaderException|RuntimeException ignored){return null;}
    }
}
