package com.jeisey.falseprophet;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Full-bleed dark canvas on every supported Android version (edge-to-edge is
        // only enforced by the OS from Android 15): transparent bars, light icons.
        // Capacitor's SystemBars plugin (capacitor.config.ts) then hands the insets
        // to the page as --safe-area-inset-* / env(safe-area-inset-*), or pads the
        // WebView natively on WebView versions that cannot report them.
        //
        // EdgeToEdge.enable() creates the window decor, and the decor is built from
        // whatever theme is active at that moment. The manifest's launch (splash)
        // theme carries a platform action bar, so switch to the real theme FIRST —
        // otherwise a "False Prophet" title bar is drawn over the top of the game
        // (seen on a Pixel 7). BridgeActivity applies the same theme again later.
        setTheme(R.style.AppTheme_NoActionBar);
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        super.onCreate(savedInstanceState);
    }
}
