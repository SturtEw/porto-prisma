package br.com.portoprisma.jogo;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/**
 * Mostra o jogo em um WebView e o mantém atualizado pelo GitHub Releases.
 * O jogo inteiro é um HTML: a versão nova é baixada, conferida por SHA-256 e usada sem reinstalar o app.
 * Instalado pelo Google Play, o app só se atualiza pelo Google Play, como a política da loja exige.
 * Se uma versão baixada não terminar de abrir, a abertura seguinte volta para a que veio no APK.
 */
public class MainActivity extends Activity {
    // Endereço reservado pelo Android para conteúdo local. Mantém o progresso salvo entre versões.
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String RELEASE = "https://github.com/" + BuildConfig.REPO + "/releases/latest/download/";
    // Únicos endereços que o jogo pode acessar: login, progresso na nuvem e, se vinculado, amigos do Facebook.
    private static final List<String> NUVEM = Arrays.asList("identitytoolkit.googleapis.com", "securetoken.googleapis.com", "firestore.googleapis.com", "graph.facebook.com");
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
                if ("https".equals(r.getUrl().getScheme()) && NUVEM.contains(r.getUrl().getHost())) return null;
                if (r.getUrl().toString().equals(ORIGIN + "index.html")) {
                    try { return new WebResourceResponse("text/html", "utf-8", game()); } catch (IOException e) { /* cai no bloqueio abaixo */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        // O jogo ocupa a tela toda, menos o recorte da câmera.
        FrameLayout tela = new FrameLayout(this);
        tela.setBackgroundColor(0xFF17A9C4);
        tela.addView(web);
        if (android.os.Build.VERSION.SDK_INT >= 28) tela.setOnApplyWindowInsetsListener((v, in) -> {
            DisplayCutout c = in.getDisplayCutout();
            if (c == null) v.setPadding(0, 0, 0, 0);
            else v.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
            return in;
        });
        setContentView(tela);
        web.loadUrl(ORIGIN + "index.html");
        if (!fromPlay()) checkUpdate();
    }

    @SuppressWarnings("deprecation")
    private boolean fromPlay() {
        try { return "com.android.vending".equals(getPackageManager().getInstallerPackageName(getPackageName())); } catch (RuntimeException e) { return false; }
    }

    /** Descarta a versão baixada quando ela falhou na última abertura ou quando o APK já traz uma mais nova. */
    private void chooseVersion() {
        int v = prefs.getInt("web", 0);
        if (v == 0) return;
        if (prefs.getBoolean("teste", false)) { prefs.edit().putInt("ruim", v).putInt("web", 0).putBoolean("teste", false).commit(); ota.delete(); return; }
        if (v <= BuildConfig.VERSION || !ota.exists()) { prefs.edit().putInt("web", 0).commit(); ota.delete(); return; }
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
                if (j.getInt("apkMinimo") > BuildConfig.VERSION) { tell("apk", v); return; }
                if (v <= Math.max(BuildConfig.VERSION, prefs.getInt("web", 0)) || v == prefs.getInt("ruim", 0)) return;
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

    private void answer(String token, String erro) {
        web.evaluateJavascript("window.onLogin&&onLogin(" + (token == null ? "null" : JSONObject.quote(token)) + ",'" + erro + "')", null);
    }
    private java.util.concurrent.Executor getMainExecutorCompat() { return r -> runOnUiThread(r); }

    // Compra de pérolas pelo Google Play. Só liga quando o app foi instalado por ele.
    private BillingClient loja;
    private final Map<String, ProductDetails> produtos = new HashMap<>();

    private void avisaCompra(String sku, String token, String estado) {
        runOnUiThread(() -> web.evaluateJavascript("window.onCompra&&onCompra(" + JSONObject.quote(sku) + "," + JSONObject.quote(token) + ",'" + estado + "')", null));
    }
    private void entrega(Purchase p) {
        String sku = p.getProducts().isEmpty() ? "" : p.getProducts().get(0);
        if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) avisaCompra(sku, p.getPurchaseToken(), "ok");
        else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) avisaCompra(sku, "", "pendente");
    }
    /** Entrega compras pagas que ainda não foram consumidas, por exemplo depois de uma queda de internet. */
    private void buscaCompras() {
        if (loja == null || !loja.isReady()) return;
        loja.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (r, lista) -> {
            for (Purchase p : lista) if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) entrega(p);
        });
    }
    private void abreLoja(final String[] ids) {
        if (loja != null || !fromPlay()) return;
        loja = BillingClient.newBuilder(this).setListener((r, lista) -> {
            if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && lista != null) for (Purchase p : lista) entrega(p);
            else avisaCompra("", "", r.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED ? "cancelado" : "falha");
        }).enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).enableAutoServiceReconnection().build();
        loja.startConnection(new BillingClientStateListener() {
            @Override public void onBillingServiceDisconnected() { }
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                List<QueryProductDetailsParams.Product> lista = new ArrayList<>();
                for (String id : ids) lista.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build());
                loja.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(lista).build(), (r2, res) -> {
                    JSONObject precos = new JSONObject();
                    for (ProductDetails d : res.getProductDetailsList()) {
                        ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                        if (o == null) continue;
                        produtos.put(d.getProductId(), d);
                        try { precos.put(d.getProductId(), o.getFormattedPrice()); } catch (org.json.JSONException e) { /* chave sempre válida */ }
                    }
                    runOnUiThread(() -> web.evaluateJavascript("window.onPrecos&&onPrecos(" + precos + ")", null));
                    buscaCompras();
                });
            }
        });
    }

    private class Bridge {
        @JavascriptInterface public boolean play() { return fromPlay(); }
        @JavascriptInterface public void produtos(String ids) { runOnUiThread(() -> abreLoja(ids.split(","))); }
        @JavascriptInterface public void comprar(String sku) {
            runOnUiThread(() -> {
                ProductDetails d = produtos.get(sku);
                if (loja == null || d == null) { avisaCompra(sku, "", "falha"); return; }
                loja.launchBillingFlow(MainActivity.this, BillingFlowParams.newBuilder().setProductDetailsParamsList(
                    Arrays.asList(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build())).build());
            });
        }
        /** O jogo chama depois de salvar as pérolas: libera o pacote para ser comprado de novo. */
        @JavascriptInterface public void consumir(String token) {
            runOnUiThread(() -> { if (loja != null) loja.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(), (r, t) -> { }); });
        }
        @JavascriptInterface public void ready() {
            prefs.edit().putBoolean("teste", false).commit();
            Log.i("PortoPrisma", "jogo pronto");
            runOnUiThread(new Runnable() { @Override public void run() { pageReady = true; if (pending != null) { web.evaluateJavascript(pending, null); pending = null; } } });
        }
        @JavascriptInterface public void reload() {
            runOnUiThread(new Runnable() { @Override public void run() { pageReady = false; prefs.edit().putBoolean("teste", true).commit(); web.clearCache(true); web.loadUrl(ORIGIN + "index.html"); } });
        }
        /** Abre a escolha de conta do Google e devolve o token ao jogo em onLogin(token, erro). */
        @JavascriptInterface public void login(final String clientId, final String nonce) {
            runOnUiThread(() -> {
                try {
                    GetCredentialRequest req = new GetCredentialRequest.Builder()
                        .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build()).build();
                    CredentialManager.create(MainActivity.this).getCredentialAsync(MainActivity.this, req, new CancellationSignal(), getMainExecutorCompat(),
                        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                            @Override public void onResult(GetCredentialResponse res) {
                                Credential c = res.getCredential();
                                if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) answer(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), "");
                                else answer(null, "falha");
                            }
                            @Override public void onError(GetCredentialException e) {
                                Log.w("PortoPrisma", "login: " + e.getType());
                                answer(null, e instanceof GetCredentialCancellationException ? "cancelado" : e instanceof NoCredentialException ? "sem-conta" : "falha");
                            }
                        });
                } catch (RuntimeException e) { Log.w("PortoPrisma", "login", e); answer(null, "falha"); }
            });
        }
        /** Abre o login do Facebook no navegador. A volta chega em onNewIntent. O jogo confere o valor de estado. */
        @JavascriptInterface public void facebook(String appId, String estado) {
            if (!appId.matches("[0-9]{5,20}") || !estado.matches("[0-9a-f]{32}")) return;
            Uri u = Uri.parse("https://www.facebook.com/v23.0/dialog/oauth").buildUpon().appendQueryParameter("client_id", appId).appendQueryParameter("redirect_uri", VOLTA_FACEBOOK)
                .appendQueryParameter("response_type", "token").appendQueryParameter("scope", "public_profile,user_friends").appendQueryParameter("state", estado).build();
            esperaFacebook = estado;
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException e) { voltaFacebook("error=falha&state=" + estado); } });
        }
        @JavascriptInterface public void logout() {
            runOnUiThread(() -> CredentialManager.create(MainActivity.this).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), getMainExecutorCompat(),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(ClearCredentialException e) { }
                }));
        }
        @JavascriptInterface public void download() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASE + "porto-prisma.apk"))); } catch (RuntimeException e) { /* aparelho sem navegador */ }
            } });
        }
    }

    private static final String VOLTA_FACEBOOK = "https://sturtew.github.io/porto-prisma/facebook.html";
    private volatile String esperaFacebook;
    private void voltaFacebook(String fragmento) { esperaFacebook = null; web.evaluateJavascript("window.onFacebook&&onFacebook(" + JSONObject.quote(fragmento) + ")", null); }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        Uri u = i.getData();
        if (u != null && "portoprisma".equals(u.getScheme()) && "facebook".equals(u.getHost()) && esperaFacebook != null) voltaFacebook(u.getEncodedFragment() == null ? "" : u.getEncodedFragment());
    }
    @Override public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", new ValueCallback<String>() { @Override public void onReceiveValue(String r) { if (!"true".equals(r)) finish(); } });
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() {
        super.onResume(); web.onResume(); buscaCompras();
        // Voltou do navegador sem concluir: avisa o jogo, para o botão não ficar travado.
        final String e = esperaFacebook;
        if (e != null) web.postDelayed(() -> { if (e.equals(esperaFacebook) && web.hasWindowFocus()) voltaFacebook("error=access_denied&state=" + e); }, 1500);
    }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
