package local.beam.remote;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.hardware.Camera;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.graphics.drawable.GradientDrawable;
import java.util.List;
import java.util.concurrent.*;

// Private activity. Frames are decoded in memory on the device and are never written or sent.
@SuppressWarnings("deprecation")
public final class ScanActivity extends Activity implements SurfaceHolder.Callback {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler handler=new Handler(Looper.getMainLooper());
    private Camera camera;
    private SurfaceView surface;
    private FrameLayout preview;
    private TextView hint;
    private boolean active,ready,done,asked;
    private int width,height;
    private int px(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private TextView label(String s,int size,int color){
        TextView t=new TextView(this);
        t.setText(s);t.setTextColor(color);t.setTextSize(size);t.setGravity(Gravity.CENTER);
        t.setPadding(px(12),px(8),px(12),px(8));return t;
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout box=new LinearLayout(this);
        box.setBackgroundColor(0xff101015);box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(px(16),px(24),px(16),px(28));
        if(Build.VERSION.SDK_INT>=35)box.setOnApplyWindowInsetsListener((v,i)->{
            android.graphics.Insets bars=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(bars.left+px(16),bars.top+px(16),bars.right+px(16),bars.bottom+px(16));return i;
        });
        TextView title=label("สแกน QR บนจอ",25,Color.WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD);box.addView(title);
        box.addView(label("เปิดเว็บ Beam บนเครื่องที่จะเล่น หรือเปิดหน้าจับคู่บนคอมพิวเตอร์",15,0xffc2c2ce));
        preview=new FrameLayout(this);
        preview.setClipChildren(true);
        FrameLayout area=new FrameLayout(this);
        area.addView(preview,new FrameLayout.LayoutParams(1,1,Gravity.CENTER));
        area.addOnLayoutChangeListener((v,l,t,r,bottom,pl,pt,pr,pb)->{
            int n=Math.min(r-l,bottom-t);
            if(n>0 && n!=preview.getLayoutParams().width){
                preview.setLayoutParams(new FrameLayout.LayoutParams(n,n,Gravity.CENTER));
            }
        });
        box.addView(area,new LinearLayout.LayoutParams(-1,0,1));
        surface=new SurfaceView(this);
        preview.addView(surface,new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER));
        surface.getHolder().addCallback(this);
        preview.addView(new View(this){
            final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c){
                int side=Math.min(getWidth(),getHeight());
                float edge=side*.105f;
                paint.setStyle(Paint.Style.FILL);paint.setColor(0x66000000);
                c.drawRect(0,0,side,edge,paint);c.drawRect(0,side-edge,side,side,paint);
                c.drawRect(0,edge,edge,side-edge,paint);c.drawRect(side-edge,edge,side,side-edge,paint);
                paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(px(4));paint.setStrokeCap(Paint.Cap.ROUND);paint.setColor(0xff6bf4bd);
                for(int i=0;i<4;i++){
                    Path p=new Path();p.moveTo(edge,edge+side*.095f);p.lineTo(edge,edge+px(10));
                    p.quadTo(edge,edge,edge+px(10),edge);p.lineTo(edge+side*.095f,edge);c.drawPath(p,paint);
                    c.rotate(90,side/2f,side/2f);
                }
            }
        },new FrameLayout.LayoutParams(-1,-1));
        hint=label("ให้ QR อยู่ในกรอบ",15,0xff91f4cd);
        box.addView(hint);
        Button cancel=new Button(this);cancel.setText("กลับไปเลือกจอ");cancel.setAllCaps(false);cancel.setTextColor(Color.WHITE);
        GradientDrawable bg=new GradientDrawable();bg.setColor(0xff262630);bg.setCornerRadius(px(15));cancel.setBackground(bg);
        cancel.setOnClickListener(v->finish());box.addView(cancel,new LinearLayout.LayoutParams(-1,px(52)));
        setContentView(box);
        preview.addOnLayoutChangeListener((v,l,t,r,bot,ol,ot,or,ob)->startIfReady());
        preview.setOnClickListener(v->focus());
    }
    @Override protected void onResume(){super.onResume();active=true;startIfReady();}
    @Override protected void onPause(){active=false;release();super.onPause();}
    @Override protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
    public void surfaceCreated(SurfaceHolder holder){ready=true;startIfReady();}
    public void surfaceChanged(SurfaceHolder holder,int f,int w,int h){startIfReady();}
    public void surfaceDestroyed(SurfaceHolder holder){ready=false;release();}
    private void release(){
        handler.removeCallbacksAndMessages(null);
        Camera c=camera;camera=null;
        if(c!=null){
            try{c.setPreviewCallback(null);c.stopPreview();}catch(RuntimeException ignored){}
            c.release();
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] result){
        super.onRequestPermissionsResult(code,names,result);
        if(code==51&&result.length>0&&result[0]==PackageManager.PERMISSION_GRANTED)startIfReady();
        else noCamera("ไม่ได้อนุญาตกล้อง กลับไปเลือกจอแล้วกรอกรหัสได้เลย");
    }
    private void noCamera(String reason){
        if(done)return;
        done=true;release();Toast.makeText(this,reason,Toast.LENGTH_LONG).show();finish();
    }
    private void startIfReady(){
        if(!ready||!active||done||camera!=null||preview.getWidth()<40)return;
        if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){
            if(!asked){asked=true;requestPermissions(new String[]{Manifest.permission.CAMERA},51);}
            return;
        }
        try{
            int index=-1;Camera.CameraInfo info=new Camera.CameraInfo();
            for(int i=0;i<Camera.getNumberOfCameras();i++){
                Camera.getCameraInfo(i,info);
                if(info.facing==Camera.CameraInfo.CAMERA_FACING_BACK){index=i;break;}
            }
            if(index<0){noCamera("ไม่พบกล้องหลัง ใช้ PIN แทนได้");return;}
            camera=Camera.open(index);
            Camera.Parameters params=camera.getParameters();
            Camera.Size best=null;
            for(Camera.Size size:params.getSupportedPreviewSizes()){
                if(best==null||Math.abs(size.width*size.height-921600)<Math.abs(best.width*best.height-921600))best=size;
            }
            if(best!=null)params.setPreviewSize(best.width,best.height);
            params.setPreviewFormat(ImageFormat.NV21);
            List<String> modes=params.getSupportedFocusModes();
            if(modes!=null&&modes.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE))
                params.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            camera.setParameters(params);
            Camera.Size actual=camera.getParameters().getPreviewSize();
            width=actual.width;height=actual.height;
            int angle=(info.orientation-getWindowManager().getDefaultDisplay().getRotation()*90+360)%360;
            camera.setDisplayOrientation(angle);
            float scale=preview.getWidth()/(float)Math.min(width,height);
            boolean swap=angle==90||angle==270;
            surface.setLayoutParams(new FrameLayout.LayoutParams(Math.round((swap?height:width)*scale),Math.round((swap?width:height)*scale),Gravity.CENTER));
            camera.setPreviewDisplay(surface.getHolder());
            camera.startPreview();focus();next(camera);
        }catch(Exception e){noCamera("เปิดกล้องไม่ได้ ปิดแอปที่ใช้กล้อง หรือเชื่อมต่อด้วย PIN");}
    }
    private void focus(){
        try{if(camera!=null && Camera.Parameters.FOCUS_MODE_AUTO.equals(camera.getParameters().getFocusMode()))camera.autoFocus((ok,c)->{});}catch(RuntimeException ignored){}
    }
    private void next(Camera expected){
        if(!active||done||camera!=expected)return;
        try{
            camera.setOneShotPreviewCallback((data,c)->{
                if(!active||done||camera!=c)return;
                final int w=width,h=height;
                worker.execute(()->{
                    String result=BeamQr.read(data,w,h);
                    handler.post(()->{
                        if(!active||done||camera!=c)return;
                        if(result!=null&&BeamQr.target(result)!=null){
                            done=true;
                            setResult(RESULT_OK,new Intent().putExtra("pairing",result));
                            finish();return;
                        }
                        if(result!=null)hint.setText("ใช้ QR จากหน้าจับคู่มือถือของ Beam เท่านั้น");
                        handler.postDelayed(()->next(c),130);
                    });
                });
            });
        }catch(RuntimeException e){noCamera("กล้องไม่พร้อม ลองสแกนอีกครั้งหรือใช้ PIN");}
    }
}
