package br.com.portoprisma.jogo;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONObject;

/**
 * Mostra o jogo em um WebView e o mantém atualizado pelo GitHub Releases.
 * O jogo inteiro é um HTML: a versão nova é baixada, conferida por SHA-256 e usada sem reinstalar o app.
 * Se uma versão baixada não terminar de abrir, a abertura seguinte volta para a que veio no APK.
 */
public class MainActivity extends Activity {
    // Endereço reservado pelo Android para conteúdo local. Mantém o progresso salvo entre versões.
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String RELEASE = "https://github.com/" + BuildInfo.REPO + "/releases/latest/download/";
    private WebView web;
    private SharedPreferences prefs;
    private File ota;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("atualizacao", MODE_PRIVATE);
        ota = new File(getFilesDir(), "jogo.html");
        chooseVersion();
        web = new WebView(this);
        web.setBackgroundColor(0xFF17A9C4);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "PPNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().equals(ORIGIN + "index.html")) {
                    try { return new WebResourceResponse("text/html", "utf-8", game()); } catch (IOException e) { /* cai no bloqueio abaixo */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            // Sem @Override: o método existe desde o Android 7, e o SDK de compilação é o 6.
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        setContentView(web);
        web.loadUrl(ORIGIN + "index.html");
        checkUpdate();
    }

    /** Descarta a versão baixada quando ela falhou na última abertura ou quando o APK já traz uma mais nova. */
    private void chooseVersion() {
        int v = prefs.getInt("web", 0);
        if (v == 0) return;
        if (prefs.getBoolean("teste", false)) { prefs.edit().putInt("ruim", v).putInt("web", 0).putBoolean("teste", false).commit(); ota.delete(); return; }
        if (v <= BuildInfo.VERSION || !ota.exists()) { prefs.edit().putInt("web", 0).commit(); ota.delete(); return; }
        prefs.edit().putBoolean("teste", true).commit();
    }

    private InputStream game() throws IOException {
        return prefs.getInt("web", 0) > 0 && ota.exists() ? new FileInputStream(ota) : getAssets().open("index.html");
    }

    private void checkUpdate() {
        new Thread(new Runnable() { @Override public void run() {
            try {
                JSONObject j = new JSONObject(new String(fetch(RELEASE + "versao.json", 65536), "UTF-8"));
                final int v = j.getInt("versao");
                if (j.getInt("apkMinimo") > BuildInfo.VERSION) { tell("apk", v); return; }
                if (v <= Math.max(BuildInfo.VERSION, prefs.getInt("web", 0)) || v == prefs.getInt("ruim", 0)) return;
                byte[] html = fetch(RELEASE + "index.html", 20 * 1024 * 1024);
                StringBuilder hex = new StringBuilder();
                for (byte b : MessageDigest.getInstance("SHA-256").digest(html)) hex.append(String.format("%02x", b));
                if (!hex.toString().equals(j.getString("sha256"))) return;
                File tmp = new File(getFilesDir(), "jogo.tmp");
                FileOutputStream o = new FileOutputStream(tmp);
                try { o.write(html); o.getFD().sync(); } finally { o.close(); }
                if (!tmp.renameTo(ota)) return;
                prefs.edit().putInt("web", v).putBoolean("teste", false).commit();
                tell("web", v);
            } catch (Exception e) { /* sem internet ou sem versão publicada: segue com a atual */ }
        } }).start();
    }

    private static byte[] fetch(String url, int max) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
            while ((n = in.read(b)) > 0) { out.write(b, 0, n); if (out.size() > max) throw new IOException("grande demais"); }
            return out.toByteArray();
        } finally { c.disconnect(); }
    }

    private volatile boolean pageReady; private String pending;
    private void tell(final String kind, final int v) {
        runOnUiThread(new Runnable() { @Override public void run() {
            String js = "window.onUpdate&&onUpdate('" + kind + "'," + v + ")";
            if (pageReady) web.evaluateJavascript(js, null); else pending = js;
        } });
    }

    private class Bridge {
        @JavascriptInterface public void ready() {
            prefs.edit().putBoolean("teste", false).commit();
            runOnUiThread(new Runnable() { @Override public void run() { pageReady = true; if (pending != null) { web.evaluateJavascript(pending, null); pending = null; } } });
        }
        @JavascriptInterface public void reload() {
            runOnUiThread(new Runnable() { @Override public void run() { pageReady = false; prefs.edit().putBoolean("teste", true).commit(); web.clearCache(true); web.loadUrl(ORIGIN + "index.html"); } });
        }
        @JavascriptInterface public void download() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASE + "porto-prisma.apk"))); } catch (RuntimeException e) { /* aparelho sem navegador */ }
            } });
        }
    }

    @Override public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", new ValueCallback<String>() { @Override public void onReceiveValue(String r) { if (!"true".equals(r)) finish(); } });
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
