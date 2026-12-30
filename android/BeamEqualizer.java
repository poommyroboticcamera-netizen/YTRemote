package local.beam.remote;

import android.media.audiofx.AudioEffect;
import android.media.audiofx.Equalizer;

// Android WebView does not expose a media session ID. Never enable the device
// output effect automatically. Session zero is optional and deprecated on Android.
final class BeamEqualizer {
    private Equalizer effect;
    private Equalizer.Settings previous;
    private boolean enabled;
    boolean active(){return effect!=null;}
    void start(){
        try{
            effect=new Equalizer(0,0);
            if(!effect.hasControl()||effect.getNumberOfBands()<3)throw new IllegalStateException();
            short[] range=effect.getBandLevelRange();
            if(range[0]>-600||range[1]<600)throw new IllegalStateException();
            previous=effect.getProperties();
            enabled=effect.getEnabled();
            set("0,0,0");
            if(effect.setEnabled(true)!=AudioEffect.SUCCESS||!effect.getEnabled())throw new IllegalStateException();
        }catch(RuntimeException e){stop();throw e;}
    }
    void set(String message){
        if(effect==null||message==null||!message.matches("-?[0-6],-?[0-6],-?[0-6]"))return;
        if(!effect.hasControl())throw new IllegalStateException();
        String[] values=message.split(",");
        int count=effect.getNumberOfBands();
        for(short i=0;i<count;i++){
            int band=i<count/3?0:i>=count-count/3?2:1;
            effect.setBandLevel(i,(short)(Integer.parseInt(values[band])*100));
        }
    }
    void stop(){
        if(effect==null)return;
        try{
            if(previous!=null&&effect.hasControl()){
                effect.setProperties(previous);
                effect.setEnabled(enabled);
            }
        }catch(RuntimeException ignored){}
        finally{effect.release();effect=null;previous=null;}
    }
}
