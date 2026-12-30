package local.beam.remote;

import android.app.Activity;
import android.app.PendingIntent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.content.*;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Bundle;
import android.os.Build;
import android.text.InputType;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;
import java.util.regex.*;
import java.net.Inet4Address;

/** Small local WebView remote, also an Android Share target for YouTube video links. */
public final class BeamActivity extends Activity {
    private static final int BG=0xff101014, PANEL=0xff23232c, DIM=0xffbdbdc9, RED=0xffe33f42;
    private static final Pattern SERVER=Pattern.compile("^(?:http://)?(\\d{1,3}(?:\\.\\d{1,3}){3})(?::(\\d{1,5}))?/?$");
    private static final Pattern LINK=Pattern.compile("https?://(?:(?:www|m|music)\\.)?(?:youtube\\.com|youtu\\.be)/[^\\s<>]+",Pattern.CASE_INSENSITIVE);
    private SharedPreferences prefs;
    private LinearLayout root,servers;
    private WebView web, browser;
    private LinearLayout searchBar;
    private boolean sending;
    private String address="",shared="";
    private NsdManager nsd;
    private NsdManager.DiscoveryListener discovery;
    private final Set<String> shown=new HashSet<>();
    private boolean choosing;
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    private TextView text(String s,int size,int color){
        TextView v=new TextView(this);v.setText(s);v.setTextSize(size);v.setTextColor(color);
        v.setPadding(dp(6),dp(8),dp(6),dp(8));return v;
    }
    private Button button(String label,int color,View.OnClickListener listener){
        Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setTextSize(15);b.setTextColor(Color.WHITE);
        b.setPadding(dp(12),dp(6),dp(12),dp(6));b.setMinHeight(dp(46));
        GradientDrawable d=new GradientDrawable();d.setCornerRadius(dp(14));d.setColor(color);b.setBackground(d);
        b.setOnClickListener(listener);return b;
    }
    private static String localUrl(String value){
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
    private static final String PICK_FEED = "local.beam.remote.PICK_FEED";
    private static final String TAB = "android.support.customtabs.";
    // Use a browser-owned tab with its own signed-in account. No login form or Google tokens in Beam.
    private void accountFeed(String path) {
        if(!path.equals("/")&&!path.equals("/feed/subscriptions"))return;
        String provider=null;
        for(String pkg:new String[]{"com.android.chrome","com.sec.android.app.sbrowser","org.mozilla.firefox","com.chrome.beta"}){
            Intent service=new Intent(TAB+"action.CustomTabsService").setPackage(pkg);
            if(getPackageManager().resolveService(service,0)!=null){provider=pkg;break;}
        }
        if(provider==null){
            toast("โปรดเปิดใช้งาน Chrome หรือ Samsung Internet แล้วลองใหม่");return;
        }
        Intent tab=new Intent(Intent.ACTION_VIEW,Uri.parse("https://m.youtube.com"+path)).setPackage(provider);
        // Chrome adds only the selected page URL when the toolbar action is pressed.
        Intent pick=new Intent(this,BeamActivity.class).setAction(PICK_FEED);
        pick.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
        PendingIntent callback=PendingIntent.getActivity(this,61,pick,flags);
        Bundle extras=new Bundle();
        extras.putBinder(TAB+"extra.SESSION",null);
        extras.putInt(TAB+"extra.TOOLBAR_COLOR",BG);
        extras.putInt(TAB+"extra.TITLE_VISIBILITY",1);
        Bundle action=new Bundle();
        Bitmap mark=BitmapFactory.decodeResource(getResources(),R.drawable.beam);
        action.putParcelable(TAB+"customaction.ICON",Bitmap.createScaledBitmap(mark,dp(24),dp(24),true));
        action.putString(TAB+"customaction.DESCRIPTION","ส่งคลิปไป Beam");
        action.putParcelable(TAB+"customaction.PENDING_INTENT",callback);
        extras.putBundle(TAB+"extra.ACTION_BUTTON_BUNDLE",action);
        ArrayList<Bundle> menus=new ArrayList<>();
        Bundle send=new Bundle();
        send.putString(TAB+"customaction.MENU_ITEM_TITLE","ส่งคลิปไป Beam");
        send.putParcelable(TAB+"customaction.PENDING_INTENT",callback);
        menus.add(send);
        extras.putParcelableArrayList(TAB+"extra.MENU_ITEMS",menus);
        tab.putExtras(extras);
        try{startActivity(tab);}
        catch(ActivityNotFoundException|SecurityException e){toast("เปิดฟีดไม่ได้ ลองอัปเดต Chrome แล้วเปิดใหม่");}
    }
    private static String sharedID(Intent intent){
        if(PICK_FEED.equals(intent.getAction()))return videoId(intent.getData());
        if(!Intent.ACTION_SEND.equals(intent.getAction()))return "";
        CharSequence value=intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String raw=value==null?null:value.toString();
        if(raw==null||raw.length()>8192)return "";
        Matcher m=LINK.matcher(raw);
        while(m.find()){
            Uri uri=Uri.parse(m.group());
            String id=videoId(uri);
            if(!id.isEmpty())return id;
        }
        return "";
    }
    private static String videoId(Uri uri){
        if(uri==null || !uri.isHierarchical() || uri.getUserInfo()!=null || uri.getPort()!=-1)return "";
        String h=uri.getHost();
        if(h==null || !("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())))return "";
        h=h.toLowerCase(Locale.ROOT);
        List<String> path=uri.getPathSegments();
        if(path.isEmpty())return "";
        String id=null;
        if(h.equals("youtu.be")||h.equals("www.youtu.be"))id=path.get(0);
        else if(h.matches("(?:(?:www|m|music)\\.)?youtube\\.com")){
            if(path.get(0).equals("watch"))id=uri.getQueryParameter("v");
            else if(path.size()>1&&path.get(0).matches("shorts|live|embed|v"))id=path.get(1);
        }
        return id!=null&&id.matches("[A-Za-z0-9_-]{11}") ? id : "";
    }
    private String handoff="";
    // Never accept a raw navigation URL, PIN, device secret or a playback command in a deep link.
    private boolean fromQr(Intent intent){
        if(!Intent.ACTION_VIEW.equals(intent.getAction()))return false;
        Uri u=intent.getData();
        if(u==null || !u.isHierarchical() || !"beamremote".equals(u.getScheme())
           || !"connect".equals(u.getEncodedAuthority()) || !"/open".equals(u.getEncodedPath())
           || u.toString().length()>7200)return false;
        String mac=u.getQueryParameter("mac");
        String code=u.getQueryParameter("ticket");
        String term=u.getQueryParameter("q");
        if(mac==null || code==null || !code.matches("[0-9a-f]{48}") || mac.length()>32
           || term!=null&&term.length()>500)return false;
        final String target=localUrl(mac);
        if(target==null || !target.equals("http://"+mac+"/"))return false;
        final String payload="transfer="+code+"&q="+Uri.encode(term==null?"":term);
        setIntent(new Intent(Intent.ACTION_MAIN));
        Runnable accept=()->{
            shared="";
            handoff=payload;
            select(target);
        };
        if(target.equals(address))accept.run();
        else {
            if(web==null && !choosing)choose();
            new android.app.AlertDialog.Builder(this)
              .setTitle("เชื่อมต่อ Beam บน Mac")
              .setMessage("ตรวจว่าที่อยู่ใต้ QR ตรงกับ "+mac+" บน Mac ของคุณก่อนเชื่อมต่อ")
              .setNegativeButton("ยกเลิก",null)
              .setPositiveButton("เชื่อมต่อ",(dialog,which)->accept.run()).show();
        }
        return true;
    }
    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);prefs=getSharedPreferences("host",MODE_PRIVATE);
        root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(BG);
        if(Build.VERSION.SDK_INT>=35)root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
        });
        setContentView(root);
        nsd=(NsdManager)getSystemService(NSD_SERVICE);
        address=prefs.getBoolean("tablet",false)?BeamQr.WEB:localUrl(prefs.getString("mac",""));
        if(saved==null && fromQr(getIntent()))return;
        shared=saved==null?sharedID(getIntent()):saved.getString("share","");
        if(prefs.getBoolean("display",false)&&shared.isEmpty())display();else if(address==null)choose();else remote();
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);setIntent(intent);
        if(fromQr(intent))return;
        if(!Intent.ACTION_SEND.equals(intent.getAction())&&!PICK_FEED.equals(intent.getAction()))return;
        shared=sharedID(intent);
        if(shared.isEmpty()){toast("โปรดเปิดคลิปก่อน แล้วกดส่งคลิปไป Beam");return;}
        if(choosing||address==null)choose();else remote();
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);out.putString("share",shared);
    }
    private boolean displaying;
    private final BeamEqualizer tone=new BeamEqualizer();
    private WebMessagePort port;
    private Button eqButton;
    private void notifyEq(){
        if(eqButton!=null)eqButton.setText(tone.active()?"ปิด EQ":"เปิด EQ");
        if(port!=null)try{port.postMessage(new WebMessage(tone.active()?"on":"off"));}catch(RuntimeException ignored){}
    }
    private void disableEq(){
        tone.stop();
        notifyEq();
    }
    private void toggleEq(){
        if(tone.active()){disableEq();return;}
        new android.app.AlertDialog.Builder(this)
            .setTitle("เปิด EQ สำหรับจอนี้?")
            .setMessage("EQ อาจเปลี่ยนเสียงทั้งเครื่อง รวมถึงแอปอื่นขณะใช้ Beam รีโมตที่จับคู่จะปรับเสียงได้ เมื่อเปลี่ยนคลิปจะปรับทุกย่านเป็น 0 dB และเมื่อออกจากหน้าจอจะคืนค่าเดิม บางเครื่องไม่รองรับ")
            .setNegativeButton("ยกเลิก",null)
            .setPositiveButton("เปิด EQ",(d,w)->{
                if(!displaying||port==null){toast("รอจอพร้อมแล้วลองอีกครั้ง");return;}
                try{tone.start();notifyEq();}
                catch(RuntimeException e){disableEq();toast("อุปกรณ์นี้ไม่รองรับ EQ ของ Beam หรือมีแอปเสียงอื่นใช้งานอยู่");}
            }).show();
    }
    // Pass a private message port only to the trusted top-level display document.
    private void display(){
        reset();choosing=false;displaying=true;
        prefs.edit().putBoolean("display",true).apply();
        String url=BeamQr.WEB.replace("/remote","/");
        LinearLayout bar=new LinearLayout(this);
        bar.setPadding(dp(8),dp(4),dp(8),dp(4));
        bar.addView(button("กลับไปเลือกจอ",PANEL,v->choose()));
        bar.addView(new View(this),new LinearLayout.LayoutParams(0,1,1));
        eqButton=button("เปิด EQ",RED,v->toggleEq());bar.addView(eqButton);
        root.addView(bar,new LinearLayout.LayoutParams(-1,-2));
        web=new WebView(this);web.setBackgroundColor(BG);web.setKeepScreenOn(true);
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        WebSettings opts=web.getSettings();
        opts.setJavaScriptEnabled(true);opts.setDomStorageEnabled(true);
        opts.setAllowFileAccess(false);opts.setAllowContentAccess(false);
        opts.setMediaPlaybackRequiresUserGesture(false);
        opts.setUserAgentString(opts.getUserAgentString()+" BeamDisplay/1.9.1");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                return r.isForMainFrame()&&!url.equals(r.getUrl().toString());
            }
            @Override public void onPageStarted(WebView v,String page,Bitmap icon){
                if(v==web){disableEq();if(port!=null)port.close();port=null;}
            }
            @Override public void onPageFinished(WebView v,String page){
                if(v!=web||!url.equals(page)||!url.equals(v.getUrl())||port!=null)return;
                WebMessagePort[] pair=v.createWebMessageChannel();port=pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort sender,WebMessage message){
                        if(pair[0]!=port||!displaying||!tone.active())return;
                        try{tone.set(message.getData());}catch(RuntimeException e){disableEq();toast("ไม่สามารถปรับ EQ ได้");}
                    }
                });
                v.postWebMessage(new WebMessage("beam-audio",new WebMessagePort[]{pair[1]}),Uri.parse(url));
                notifyEq();
            }
        });
        web.loadUrl(url);
    }
    @Override protected void onPause(){
        if(displaying)disableEq();
        super.onPause();
    }
    private void reset(){
        if(displaying){
            disableEq();eqButton=null;
            if(port!=null)port.close();
            port=null;displaying=false;
        }
        stopScan();closeBrowser();root.removeAllViews();
        if(web!=null){web.stopLoading();web.destroy();web=null;}
    }
    private void select(String url){
        if(url==null){toast("ตรวจ IP และพอร์ตตามที่แสดงบน Mac");return;}
        address=url;
        SharedPreferences.Editor edit=prefs.edit().putBoolean("tablet",BeamQr.WEB.equals(url));
        if(!BeamQr.WEB.equals(url)){
            LinkedHashSet<String> recent=new LinkedHashSet<>();
            recent.add(url);
            recent.add(prefs.getString("mac",""));
            Collections.addAll(recent,prefs.getString("recent","").split(","));
            recent.remove("");ArrayList<String> urls=new ArrayList<>(recent);
            edit.putString("mac",url).putString("recent",android.text.TextUtils.join(",",urls.subList(0,Math.min(5,urls.size()))));
        }
        edit.apply();remote();
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=182||result!=RESULT_OK||data==null)return;
        String raw=data.getStringExtra("pairing");
        String target=BeamQr.target(raw);
        if(target==null){toast("QR ไม่ถูกต้อง");return;}
        handoff=raw.substring(target.length()+1);select(target);
    }
    private void choose(){
        reset();prefs.edit().putBoolean("display",false).apply();choosing=true;shown.clear();
        ScrollView scroll=new ScrollView(this);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(20),dp(24),dp(20),dp(20));scroll.addView(box);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,-1));
        ImageView mark=new ImageView(this);mark.setImageResource(R.drawable.beam);box.addView(mark,dp(64),dp(64));
        box.addView(text("เลือกจอที่จะเล่น",25,Color.WHITE));
        box.addView(button("สแกน QR บนจอ",RED,v->startActivityForResult(new Intent(this,ScanActivity.class),182)));
        box.addView(button("จอเว็บ • ใส่รหัสหรือเชื่อมต่ออีกครั้ง",PANEL,v->select(BeamQr.WEB)));
        box.addView(button("ประวัติจอเว็บ",PANEL,v->{handoff="history";select(BeamQr.WEB);}));
        box.addView(text("เปิดลิงก์ Beam ในเบราว์เซอร์ของเครื่องที่จะเล่น ไม่ต้องติดตั้งแอปบนจอ แล้วใช้มือถือสแกน QR หรือกรอกรหัส 8 หลัก",16,DIM));
        box.addView(button("แชร์ลิงก์เปิดจอเล่น",PANEL,v->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,BeamQr.WEB.replace("/remote","/")),"ส่งลิงก์จอเล่น"))));
        box.addView(button("ใช้เครื่องนี้เป็นจอเล่น • EQ",PANEL,v->display()));
        box.addView(text("Mac หรือ PC",21,Color.WHITE));
        box.addView(text("เปิด Beam 1.7 บน Mac แล้วใช้ Wi-Fi เดียวกัน แตะที่อยู่ที่ตรงกับหน้า QR ของคุณ แล้วใส่ PIN ครั้งแรก",16,DIM));
        if(!shared.isEmpty())box.addView(text("มีคลิปจาก YouTube รออยู่",15,0xff77eac1));
        String last=localUrl(prefs.getString("mac",""));
        if(last!=null)box.addView(button("เปิดเครื่องเดิม  "+last.substring(7,last.length()-1),PANEL,v->select(last)));
        for(String value:prefs.getString("recent","").split(",")){
            String url=localUrl(value);
            if(url!=null&&!url.equals(last))box.addView(button("เคยใช้  "+url.substring(7,url.length()-1),PANEL,v->select(url)));
        }
        servers=new LinearLayout(this);servers.setOrientation(LinearLayout.VERTICAL);box.addView(servers);
        box.addView(text("ถ้าไม่พบ Mac ให้กรอกที่อยู่ใต้ QR",15,DIM));
        EditText ip=new EditText(this);ip.setSingleLine();ip.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        ip.setHint("192.168.1.20:43880");ip.setTextColor(Color.WHITE);ip.setHintTextColor(DIM);box.addView(ip);
        box.addView(button("เชื่อมต่อ",RED,v->select(localUrl(ip.getText().toString()))));
        box.addView(text("เมื่อจับคู่แล้ว พิมพ์ชื่อคลิปใน Beam กดค้นหา แล้วเลือกคลิปเพื่อเล่นบน Mac",15,DIM));
        scan();
    }
    private void addServer(String url){
        if(!choosing||url==null||!shown.add(url)||url.equals(address)||shown.size()>12)return;
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);
        servers.addView(button("Beam   "+url.substring(7,url.length()-1),RED,v->select(url)),lp);
    }
    private void scan(){
        if(nsd==null||discovery!=null)return;
        discovery=new NsdManager.DiscoveryListener(){
            public void onDiscoveryStarted(String s){}
            public void onDiscoveryStopped(String s){}
            public void onStartDiscoveryFailed(String s,int code){}
            public void onStopDiscoveryFailed(String s,int code){}
            public void onServiceLost(NsdServiceInfo info){}
            public void onServiceFound(NsdServiceInfo info){
                if(!info.getServiceName().startsWith("Beam Remote"))return;
                try{ nsd.resolveService(info,new NsdManager.ResolveListener(){
                    public void onResolveFailed(NsdServiceInfo i,int code){}
                    public void onServiceResolved(NsdServiceInfo i){
                        if(!(i.getHost() instanceof Inet4Address))return;
                        final String url=localUrl(i.getHost().getHostAddress()+":"+i.getPort());
                        runOnUiThread(()->addServer(url));
                    }
                });}catch(RuntimeException ignored){}
            }
        };
        try{nsd.discoverServices("_beamremote._tcp.",NsdManager.PROTOCOL_DNS_SD,discovery);}
        catch(RuntimeException ignored){discovery=null;}
    }
    private void stopScan(){
        if(discovery==null)return;
        try{nsd.stopServiceDiscovery(discovery);}catch(RuntimeException ignored){}
        discovery=null;
    }
    // This browser has no bridge, injected scripts, page extraction or remote credentials.
    // Only an explicit toolbar action reads its currently visible URL.
    private static boolean youtubePage(Uri u) {
        if (u==null || !"https".equals(u.getScheme()) || u.getUserInfo()!=null || u.getPort()!=-1) return false;
        String h=u.getHost();
        return "www.youtube.com".equals(h)||"m.youtube.com".equals(h)||"youtube.com".equals(h)
                ||"consent.youtube.com".equals(h)||"consent.google.com".equals(h);
    }
    private void closeBrowser(){
        WebView old=browser;
        browser=null;sending=false;
        if(old!=null){
            root.removeView(old);
            root.removeView(searchBar);
            searchBar=null;
            old.stopLoading();
            old.destroy();
            if(web!=null)web.setVisibility(View.VISIBLE);
            if(root.getChildCount()>0)root.getChildAt(0).setVisibility(View.VISIBLE);
        }
    }
    private void pick(boolean queue){
        if(browser==null||sending||web==null)return;
        String page=browser.getUrl();
        Uri u=page==null?null:Uri.parse(page);
        String id=youtubePage(u)?videoId(u):"";
        if(id.isEmpty()){
            toast("เลือกวิดีโอในผลค้นหาก่อน แล้วแตะปุ่มด้านบน");
            return;
        }
        String local=web.getUrl();
        if(local==null||!(local.equals(address)||local.startsWith(address+"#"))){
            toast("กลับไปเชื่อมต่อจอก่อน");return;
        }
        final WebView current=browser;
        sending=true;
        // Execute only in Beam's local remote. Both arguments come from a strict allowlist.
        String op=queue?"add":"load";
        web.evaluateJavascript("typeof window.beamPick==='function' && window.beamPick('"+id+"','"+op+"')",ok->{
            if(current!=browser)return;
            sending=false;
            if("true".equals(ok)){
                closeBrowser();
            }else{
                shared=id;
                toast("ตรวจการเชื่อมต่อ แล้วแตะยืนยันคลิปใน Beam");
                remote();
            }
        });
    }
    private void youtube(Uri uri){
        if(!youtubePage(uri)||browser!=null||web==null)return;
        web.clearFocus();
        android.view.inputmethod.InputMethodManager keyboard=(android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE);
        if(keyboard!=null)keyboard.hideSoftInputFromWindow(web.getWindowToken(),0);
        web.setVisibility(View.GONE);
        root.getChildAt(0).setVisibility(View.GONE);
        searchBar=new LinearLayout(this);
        searchBar.setGravity(Gravity.CENTER);
        searchBar.setPadding(dp(6),dp(5),dp(6),dp(5));
        searchBar.addView(button("‹ Beam",PANEL,v->closeBrowser()));
        Button play=button(BeamQr.WEB.equals(address)?"เล่นบนจอ":"เล่นบน Mac",RED,v->pick(false));
        LinearLayout.LayoutParams mid=new LinearLayout.LayoutParams(0,-2,1);
        mid.setMargins(dp(6),0,dp(6),0);
        searchBar.addView(play,mid);
        searchBar.addView(button("+ คิว",PANEL,v->pick(true)));
        root.addView(searchBar,new LinearLayout.LayoutParams(-1,-2));
        browser=new WebView(this);
        browser.setBackgroundColor(BG);
        root.addView(browser,new LinearLayout.LayoutParams(-1,0,1));
        WebSettings opts=browser.getSettings();
        opts.setJavaScriptEnabled(true);
        opts.setDomStorageEnabled(true);
        opts.setAllowFileAccess(false);
        opts.setAllowContentAccess(false);
        opts.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        browser.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                if(!r.isForMainFrame())return false;
                if(youtubePage(r.getUrl()))return false;
                if(r.hasGesture())toast("หน้านี้เปิดใน Beam ไม่ได้ ลองเลือกวิดีโอสาธารณะ");
                return true;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(v==browser&&r.isForMainFrame())toast("โหลด YouTube ไม่ได้ ตรวจอินเทอร์เน็ต หรือใช้คีย์บน Mac");
            }
        });
        browser.loadUrl(uri.toString());
    }
    @Override public void onBackPressed(){
        if(displaying){choose();return;}
        if(browser==null){super.onBackPressed();return;}
        if(browser.canGoBack())browser.goBack();else closeBrowser();
    }
    private void remote(){
        reset();prefs.edit().putBoolean("display",false).apply();choosing=false;
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(10),dp(5),dp(10),dp(4));
        bar.addView(button("เลือกจอ",PANEL,v->choose()));
        TextView addr=text(BeamQr.WEB.equals(address)?"จอเว็บ":Uri.parse(address).getHost(),12,DIM);addr.setGravity(Gravity.CENTER);
        bar.addView(addr,new LinearLayout.LayoutParams(0,-2,1));
        bar.addView(button("ฟีดของฉัน",RED,v->accountFeed("/")));
        root.addView(bar,new LinearLayout.LayoutParams(-1,-2));
        web=new WebView(this);web.setBackgroundColor(BG);
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        WebSettings opts=web.getSettings();
        opts.setJavaScriptEnabled(true);opts.setDomStorageEnabled(true);
        opts.setAllowFileAccess(false);opts.setAllowContentAccess(false);
        opts.setUserAgentString(opts.getUserAgentString()+" BeamAndroid/1.9.1");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(u.toString().equals(address)||u.toString().startsWith(address+"#"))return false;
                if(r.isForMainFrame() && v==web && youtubePage(u) && "www.youtube.com".equals(u.getHost())){
                    if("/feed/subscriptions".equals(u.getPath())&&r.hasGesture()){
                        accountFeed("/feed/subscriptions");
                    }else if("/".equals(u.getPath())&&r.hasGesture()){
                        accountFeed("/");
                    }else if("/results".equals(u.getPath())){
                        String q=u.getQueryParameter("search_query");
                        if(q!=null&&!q.trim().isEmpty()&&q.length()<=500){
                            Uri target=Uri.parse("https://m.youtube.com/results").buildUpon().appendQueryParameter("search_query",q).build();
                            youtube(target);
                        }
                    }else if(r.hasGesture())youtube(u);
                }
                return true;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame()&&v==web)root.post(()->{
                    if(v==web){toast(BeamQr.WEB.equals(address)?"เปิดเว็บไม่ได้ ตรวจอินเทอร์เน็ต":"เปิด Beam บน Mac แล้วตรวจ Wi-Fi และที่อยู่");choose();}
                });
            }
            @Override public void onPageFinished(WebView v,String url){
                if(v==web&&url.startsWith(address))shared="";
            }
        });
        String fragment=!handoff.isEmpty()?"#"+handoff:shared.isEmpty()?"":"#share="+shared;
        handoff="";
        web.loadUrl(address+fragment);
    }
    @Override protected void onStart(){super.onStart();if(choosing)scan();}
    @Override protected void onStop(){stopScan();super.onStop();}
    @Override protected void onDestroy(){reset();super.onDestroy();}
}
