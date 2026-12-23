package ru.borozdov.finapoints;

import android.os.Build;
import android.view.View;
import android.view.Window;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin
public class FinaChrome extends Plugin {
    // Отступы и иконки обслуживает SystemBars. До WebView 140 отступами
    // владеет нативный контейнер, цвет страницы в них не виден.
    @PluginMethod
    public void setCanvas(PluginCall call) {
        int color = call.getBoolean("light", false) ? 0xfffafafa : 0xff0d0d0d;
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            View container = (View) getBridge().getWebView().getParent();
            container.setBackgroundColor(color);
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                window.setStatusBarColor(color);
                // На Android 7 значки навигации всегда светлые.
                window.setNavigationBarColor(Build.VERSION.SDK_INT < Build.VERSION_CODES.O ? 0xff0d0d0d : color);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setNavigationBarContrastEnforced(false);
                window.setStatusBarContrastEnforced(false);
            }
            call.resolve();
        });
    }
}
