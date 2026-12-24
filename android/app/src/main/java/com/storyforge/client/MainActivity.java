package com.storyforge.client;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        ClientDiagnosticsPlugin.monitor(this);
        registerPlugin(ClientDiagnosticsPlugin.class);
        registerPlugin(StoryForgeHttpPlugin.class);
        registerPlugin(ClientUpdatePlugin.class);
        registerPlugin(StoryForgeFilesPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    delegateBack();
                    return;
                }
                getBridge().getWebView().evaluateJavascript(
                    "!!document.querySelector('[data-android-novel]') && " +
                    "!window.dispatchEvent(new Event('storyforge-novel-back', {cancelable:true}))",
                    result -> {
                        if (!"true".equals(result) && !isFinishing() && !isDestroyed()) delegateBack();
                    });
            }

            private void delegateBack() {
                setEnabled(false);
                try {
                    getOnBackPressedDispatcher().onBackPressed();
                } finally {
                    setEnabled(true);
                }
            }
        });
    }
}
