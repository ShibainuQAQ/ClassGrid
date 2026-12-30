package com.shibainuqaq.classgrid;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;

@CapacitorPlugin(name = "ScheduleOcr")
public class ScheduleOcrPlugin extends Plugin {

    private static volatile String pendingSharedImageDataUrl = null;
    private static volatile ScheduleOcrPlugin activeInstance = null;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static void setPendingSharedImage(String dataUrl) {
        if (dataUrl == null || dataUrl.isEmpty()) return;
        pendingSharedImageDataUrl = dataUrl;
        ScheduleOcrPlugin instance = activeInstance;
        if (instance != null) {
            JSObject payload = new JSObject();
            payload.put("dataUrl", dataUrl);
            instance.notifyListeners("sharedScreenshotReceived", payload, true);
        }
    }

    @PluginMethod
    public void consumePendingSharedImage(PluginCall call) {
        String data = pendingSharedImageDataUrl;
        pendingSharedImageDataUrl = null;
        JSObject ret = new JSObject();
        ret.put("dataUrl", data != null ? data : JSObject.NULL);
        call.resolve(ret);
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", true);
        ret.put("engine", "mlkit-chinese");
        call.resolve(ret);
    }

    @PluginMethod
    public void recognizeImage(PluginCall call) {
        String rawBase64 = call.getString("imageBase64", "");
        if (rawBase64 == null || rawBase64.isEmpty()) {
            call.reject("缺少图片数据");
            return;
        }

        String base64Part = rawBase64;
        int commaIdx = rawBase64.indexOf(',');
        if (commaIdx >= 0 && rawBase64.substring(0, commaIdx).contains("base64")) {
            base64Part = rawBase64.substring(commaIdx + 1);
        }

        byte[] decoded;
        try {
            decoded = Base64.decode(base64Part, Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("图片 Base64 解码失败: " + e.getMessage(), e);
            return;
        }

        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(decoded, 0, decoded.length, bounds);

        int sampleSize = 1;
        int maxDim = 2400;
        while ((bounds.outWidth / sampleSize) > maxDim || (bounds.outHeight / sampleSize) > maxDim) {
            sampleSize *= 2;
        }

        BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
        decodeOpts.inSampleSize = sampleSize;
        Bitmap bitmap = BitmapFactory.decodeByteArray(decoded, 0, decoded.length, decodeOpts);
        if (bitmap == null) {
            call.reject("无法解析图片文件");
            return;
        }

        final int imgWidth = bitmap.getWidth();
        final int imgHeight = bitmap.getHeight();
        InputImage image = InputImage.fromBitmap(bitmap, 0);
        TextRecognizer recognizer = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());

        recognizer.process(image)
                .addOnSuccessListener(visionText -> {
                    try {
                        JSArray blocksArr = new JSArray();
                        for (Text.TextBlock block : visionText.getTextBlocks()) {
                            JSObject bObj = new JSObject();
                            bObj.put("text", block.getText());
                            Rect bRect = block.getBoundingBox();
                            bObj.put("left", bRect != null ? bRect.left : 0);
                            bObj.put("top", bRect != null ? bRect.top : 0);
                            bObj.put("right", bRect != null ? bRect.right : 0);
                            bObj.put("bottom", bRect != null ? bRect.bottom : 0);

                            JSArray linesArr = new JSArray();
                            for (Text.Line line : block.getLines()) {
                                JSObject lObj = new JSObject();
                                lObj.put("text", line.getText());
                                Rect lRect = line.getBoundingBox();
                                lObj.put("left", lRect != null ? lRect.left : 0);
                                lObj.put("top", lRect != null ? lRect.top : 0);
                                lObj.put("right", lRect != null ? lRect.right : 0);
                                lObj.put("bottom", lRect != null ? lRect.bottom : 0);
                                linesArr.put(lObj);
                            }
                            bObj.put("lines", linesArr);
                            blocksArr.put(bObj);
                        }

                        JSObject result = new JSObject();
                        result.put("width", imgWidth);
                        result.put("height", imgHeight);
                        result.put("fullText", visionText.getText());
                        result.put("blocks", blocksArr);
                        call.resolve(result);
                    } finally {
                        bitmap.recycle();
                        recognizer.close();
                    }
                })
                .addOnFailureListener(e -> {
                    bitmap.recycle();
                    recognizer.close();
                    call.reject("离线 OCR 识别失败: " + e.getMessage(), e);
                });
    }
}
