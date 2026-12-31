package local.beam.remote;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import java.util.function.Consumer;

/** Device picker. All rows grow with their labels, including when Android scales text. */
final class ScreenChooser extends ScrollView {
    private final LinearLayout online, nearby;
    private static final int MUTED=0xffbabac9;
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private LinearLayout column(){
        LinearLayout box=new LinearLayout(getContext());
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }
    private void append(LinearLayout section,View view,int gap){
        LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);
        params.topMargin=dp(gap);
        section.addView(view,params);
    }
    private TextView label(String value,int sp,boolean heading){
        TextView text=new TextView(getContext());
        text.setText(value);
        text.setTextSize(sp);
        text.setTextColor(heading?Color.WHITE:MUTED);
        if(heading)text.setTypeface(Typeface.DEFAULT_BOLD);
        text.setLineSpacing(dp(2),1);
        return text;
    }
    ScreenChooser(Context context,boolean hasClip){
        super(context);
        setBackgroundColor(0xff101014);
        LinearLayout box=column();
        box.setPadding(dp(20),dp(18),dp(20),dp(28));
        addView(box,new ScrollView.LayoutParams(-1,-2,Gravity.CENTER_HORIZONTAL));
        TextView logo=label("Beam",21,true);
        logo.setGravity(Gravity.CENTER_VERTICAL);
        android.graphics.drawable.Drawable mark=context.getDrawable(R.drawable.beam);
        mark.setBounds(0,0,dp(36),dp(36));
        logo.setCompoundDrawables(mark,null,null,null);
        logo.setCompoundDrawablePadding(dp(10));
        append(box,logo,0);
        append(box,label("เลือกจอที่จะเล่น",25,true),20);
        if(hasClip)append(box,label("มีคลิปจาก YouTube รออยู่",15,false),6);
        online=column();
        nearby=column();
        LinearLayout groups=new LinearLayout(context){
            @Override protected void onMeasure(int width,int height){
                boolean wide=MeasureSpec.getSize(width)>=dp(680)*Math.max(1,getResources().getConfiguration().fontScale);
                int direction=wide?HORIZONTAL:VERTICAL;
                if(getOrientation()!=direction||online.getLayoutParams().width==-2){
                    setOrientation(direction);
                    online.setLayoutParams(new LayoutParams(wide?0:-1,-2,wide?1:0));
                    LayoutParams second=new LayoutParams(wide?0:-1,-2,wide?1:0);
                    if(wide)second.setMarginStart(dp(28));else second.topMargin=dp(24);
                    nearby.setLayoutParams(second);
                }
                super.onMeasure(width,height);
            }
        };
        groups.addView(online,-2,-2);
        groups.addView(nearby,-2,-2);
        append(box,groups,6);
        append(online,label("เปิด Beam บนจอเล่น แล้วสแกน QR หรือใส่รหัสจากจอ",15,false),0);
        append(nearby,label("คอมพิวเตอร์ใน Wi-Fi เดียวกัน",18,true),0);
        append(nearby,label("สำหรับ Mac หรือ PC ที่ติดตั้ง Beam",14,false),4);
    }
    @Override protected void onMeasure(int width,int height){
        super.onMeasure(MeasureSpec.makeMeasureSpec(Math.min(dp(1040),MeasureSpec.getSize(width)),MeasureSpec.EXACTLY),height);
    }
    private Button row(LinearLayout parent,String title,int icon,boolean primary,OnClickListener action){
        Button b=new Button(getContext());
        b.setAllCaps(false);
        b.setSingleLine(false);
        b.setMaxLines(Integer.MAX_VALUE);
        b.setMinWidth(0);
        b.setMinHeight(dp(primary?60:54));
        b.setTextSize(16);
        b.setTextColor(Color.WHITE);
        b.setText(title);
        b.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
        b.setPadding(dp(16),dp(11),dp(16),dp(11));
        b.setCompoundDrawablePadding(dp(14));
        b.setCompoundDrawablesWithIntrinsicBounds(icon,0,0,0);
        GradientDrawable bg=new GradientDrawable();
        bg.setCornerRadius(dp(16));
        bg.setColor(primary?0xffcd303b:0xff24242e);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x44ffffff),bg,null));
        b.setOnClickListener(action);
        append(parent,b,12);
        return b;
    }
    void action(String title,int icon,OnClickListener listener){
        row(online,title,icon,icon==R.drawable.scan,listener);
    }
    void device(String label,String url,OnClickListener connect){
        row(nearby,label+"\n"+url.substring(7,url.length()-1),R.drawable.monitor,false,connect);
    }
    LinearLayout manual(Consumer<String> connect){
        LinearLayout discovered=column();
        append(nearby,discovered,0);
        LinearLayout form=column();
        form.setVisibility(GONE);
        row(nearby,"ใส่ IP เอง",R.drawable.add,false,v->{
            boolean expand=form.getVisibility()!=VISIBLE;
            form.setVisibility(expand?VISIBLE:GONE);
            Button toggle=(Button)v;
            toggle.setText(expand?"ซ่อนช่องใส่ IP":"ใส่ IP เอง");
            toggle.setCompoundDrawablesWithIntrinsicBounds(expand?R.drawable.minus:R.drawable.add,0,0,0);
            if(expand)post(()->fullScroll(FOCUS_DOWN));
        });
        append(nearby,form,0);
        TextView prompt=label("กรอกที่อยู่ใต้ QR บนคอมพิวเตอร์ แล้วใส่ PIN เมื่อจับคู่ครั้งแรก",15,false);
        append(form,prompt,12);
        EditText ip=new EditText(getContext());
        ip.setId(View.generateViewId());
        prompt.setLabelFor(ip.getId());
        ip.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        ip.setSingleLine();
        ip.setMinHeight(dp(48));
        ip.setHint("192.168.1.20:43880");
        ip.setTextColor(Color.WHITE);
        ip.setHintTextColor(MUTED);
        append(form,ip,6);
        row(form,"เชื่อมต่อ",R.drawable.monitor,true,v->connect.accept(ip.getText().toString()));
        return discovered;
    }
}
