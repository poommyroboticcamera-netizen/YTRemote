package local.beam.remote;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.common.BitMatrix;

// Compile with android/BeamQr.java and ZXing, then run local.beam.remote.CheckQr.
public class CheckQr {
 public static void main(String[] args)throws Exception{
  String expected=BeamQr.WEB+"#"+"1".repeat(32)+"."+"e".repeat(32);
  BitMatrix m=new QRCodeWriter().encode(expected,BarcodeFormat.QR_CODE,500,500);
  byte[] pixels=new byte[500*500];
  for(int y=0;y<500;y++)for(int x=0;x<500;x++)pixels[y*500+x]=(byte)(m.get(x,y)?0:255);
  String url=BeamQr.read(pixels,500,500);
  if(!expected.equals(url)||!BeamQr.WEB.equals(BeamQr.target(url)))throw new Error("cannot decode");
  if(BeamQr.target(url+"1")!=null||BeamQr.target(url.replace("site","site.evil"))!=null
      ||BeamQr.target(url.replace("https","http"))!=null)throw new Error("invalid QR accepted");
  String local="http://192.168.1.40:43880/";
  if(!local.equals(BeamQr.target(local+"#pair="+"1".repeat(48))))throw new Error("old QR rejected");
  System.out.println("Android QR test passed");
 }
}
