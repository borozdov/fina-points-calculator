package ru.borozdov.finapoints;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FinaChrome.class);
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = bridge.getWebView();
                web.evaluateJavascript("(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); return !!d })()", closed -> {
                    if ("true".equals(closed)) return;
                    if (web.canGoBack()) {
                        web.goBack();
                        return;
                    }
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                });
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // BridgeActivity вызывает onNewIntent и при холодном запуске.
        if (bridge == null || intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return;
        String query = FinaWidgetProvider.resultQuery(this, id);
        Uri url = Uri.parse(bridge.getAppUrl()).buildUpon().encodedQuery(query).build();
        bridge.getWebView().loadUrl(url.toString());
    }
}
