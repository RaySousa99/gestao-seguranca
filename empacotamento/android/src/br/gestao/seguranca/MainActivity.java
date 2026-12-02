package br.gestao.seguranca;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Gestão de Segurança — aplicativo Android.
 * O sistema fica dentro do próprio APK (pasta assets/www) e é servido em um
 * endereço interno seguro (https://app.gestao.local). Assim ele abre mesmo sem
 * internet; quando há conexão, sincroniza com o banco online (Supabase).
 */
public class MainActivity extends Activity {
    private static final String HOST = "app.gestao.local";
    private static final String INICIO = "https://" + HOST + "/index.html";
    private static final int REQ_ARQUIVO = 1;
    private WebView web;
    private ValueCallback<Uri[]> retornoArquivo;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#0F2A4F"));
        w.setNavigationBarColor(Color.parseColor("#0F2A4F"));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F2F4F8"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null; // internet: Supabase, fontes etc.
                String caminho = u.getPath();
                if (caminho == null || caminho.isEmpty() || caminho.equals("/")) caminho = "/index.html";
                Map<String, String> cab = new HashMap<>();
                cab.put("Cache-Control", "no-cache");
                try {
                    InputStream in = getAssets().open("www" + caminho);
                    return new WebResourceResponse(tipo(caminho), "UTF-8", 200, "OK", cab, in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", cab, new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                Uri u = Uri.parse(url);
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true; // links externos abrem no navegador
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (retornoArquivo != null) retornoArquivo.onReceiveValue(null);
                retornoArquivo = cb;
                try { startActivityForResult(p.createIntent(), REQ_ARQUIVO); }
                catch (Exception e) { retornoArquivo = null; return false; }
                return true;
            }
        });

        web.addJavascriptInterface(new Ponte(), "AndroidBridge");
        if (estado != null) web.restoreState(estado);
        else web.loadUrl(INICIO);
    }

    private static String tipo(String c) {
        c = c.toLowerCase();
        if (c.endsWith(".html")) return "text/html";
        if (c.endsWith(".js")) return "text/javascript";
        if (c.endsWith(".css")) return "text/css";
        if (c.endsWith(".png")) return "image/png";
        if (c.endsWith(".svg")) return "image/svg+xml";
        if (c.endsWith(".json") || c.endsWith(".webmanifest")) return "application/json";
        return "application/octet-stream";
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onActivityResult(int req, int res, Intent dados) {
        if (req == REQ_ARQUIVO && retornoArquivo != null) {
            retornoArquivo.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, dados));
            retornoArquivo = null;
            return;
        }
        super.onActivityResult(req, res, dados);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    /** Ponte usada pelo sistema para salvar relatórios e backups na pasta Downloads. */
    public class Ponte {
        @JavascriptInterface
        public String salvarArquivo(String nome, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                final String destino;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put("_display_name", nome);
                    cv.put("mime_type", tipoArquivo(nome));
                    cv.put("relative_path", "Download/GestaoSeguranca");
                    Uri uri = getContentResolver().insert(Uri.parse("content://media/external/downloads"), cv);
                    if (uri == null) return "Não foi possível criar o arquivo";
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(bytes);
                    os.close();
                    destino = "Downloads/GestaoSeguranca";
                } else {
                    File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "GestaoSeguranca");
                    if (!dir.exists()) dir.mkdirs();
                    FileOutputStream fo = new FileOutputStream(new File(dir, nome));
                    fo.write(bytes);
                    fo.close();
                    destino = dir.getAbsolutePath();
                }
                runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, "Salvo em " + destino, Toast.LENGTH_LONG).show(); } });
                return "ok";
            } catch (Exception e) {
                return e.getMessage() == null ? "erro" : e.getMessage();
            }
        }
    }

    private static String tipoArquivo(String n) {
        n = n.toLowerCase();
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".csv")) return "text/csv";
        if (n.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        if (n.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }
}
