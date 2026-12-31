package com.educa.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "EducaWebView";

    // Freno anti-bucle: si el renderer vuelve a caer dentro de esta ventana, se deja que la app muera
    // (mejor un cierre que un ciclo infinito de reinicios).
    private static final long MIN_RECOVERY_GAP_MS = 10_000L;
    private static long lastRecoveryAt = 0L;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Sin este gancho, cuando el proceso renderer del WebView muere (crash nativo de Chromium, o el
        // sistema lo mata por memoria) Chromium tumba TODA la app: "Render process crash wasn't handled
        // by all associated webviews, triggering application crash". Al devolver true la app sobrevive y
        // se recrea la actividad con un WebView nuevo; la sesión sigue en las cookies del CookieManager.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.e(TAG, "WebView renderer gone (didCrash=" + detail.didCrash() + ")");

                long now = SystemClock.elapsedRealtime();
                if (lastRecoveryAt != 0L && now - lastRecoveryAt < MIN_RECOVERY_GAP_MS) {
                    Log.e(TAG, "Second renderer loss within " + MIN_RECOVERY_GAP_MS + " ms, not recovering");
                    return false;
                }
                lastRecoveryAt = now;

                runOnUiThread(MainActivity.this::recreate);
                return true;
            }
        });
    }
}
