package com.storyforge.client;

import android.content.Context;
import android.util.AttributeSet;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputConnectionWrapper;
import android.view.inputmethod.InputMethodManager;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.CapacitorWebView;
import java.util.Collections;

/** Keep WebView in charge of every edit. Only the IME's selection notification is expedited. */
public final class ManuscriptWebView extends CapacitorWebView {
    private final ManuscriptBoundary boundary = new ManuscriptBoundary();
    private boolean connected;
    private InputConnection target;
    private volatile InputConnection current;

    public ManuscriptWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(this, "StoryForgeParagraph", Collections.singleton("https://localhost"),
            (view, message, origin, mainFrame, reply) -> {
                if (!mainFrame) return;
                if (!hasWindowFocus() || !hasFocus() || message.getType() != WebMessageCompat.TYPE_STRING) {
                    boundary.clear();
                    return;
                }
                boundary.receive(message.getData());
            });
        connected = true;
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN) boundary.clear();
        return super.onTouchEvent(event);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        if (!focused) boundary.clear();
        super.onWindowFocusChanged(focused);
    }

    @Override public InputConnection onCreateInputConnection(EditorInfo info) {
        InputConnection base = super.onCreateInputConnection(info);
        if (!connected || base == null || !ManuscriptBoundary.multiline(info.inputType)) {
            boundary.clear();
            current = target = null;
            return base;
        }
        boundary.reconcile(info.initialSelStart, info.initialSelEnd);
        // Chromium may request the same connection repeatedly during a keyboard
        // change. Android can dispatch to any one of those returned wrappers.
        if (target == base) return current;
        target = base;
        current = new InputConnectionWrapper(base, false) {
            private int batchDepth;

            private void cancel() {
                if (current == this) boundary.clear();
            }

            @Override public boolean beginBatchEdit() {
                boolean accepted = super.beginBatchEdit();
                if (accepted) batchDepth++;
                return accepted;
            }

            @Override public boolean endBatchEdit() {
                if (batchDepth > 0) batchDepth--;
                return super.endBatchEdit();
            }

            @Override public boolean setSelection(int start, int end) {
                cancel();
                return super.setSelection(start, end);
            }

            @Override public boolean setComposingRegion(int start, int end) {
                cancel();
                return super.setComposingRegion(start, end);
            }

            @Override public boolean setComposingText(CharSequence text, int cursor) {
                cancel();
                return super.setComposingText(text, cursor);
            }

            @Override public boolean commitText(CharSequence text, int cursor) {
                cancel();
                return super.commitText(text, cursor);
            }

            @Override public boolean deleteSurroundingText(int before, int after) {
                cancel();
                return super.deleteSurroundingText(before, after);
            }

            @Override public boolean sendKeyEvent(KeyEvent event) {
                if (current != this || event.getAction() != KeyEvent.ACTION_DOWN) return super.sendKeyEvent(event);
                ManuscriptBoundary.Break next = boundary.take(batchDepth == 0
                    && event.getKeyCode() == KeyEvent.KEYCODE_ENTER && event.hasNoModifiers()
                    && event.getRepeatCount() == 0 && (event.getFlags() & KeyEvent.FLAG_SOFT_KEYBOARD) != 0);
                boolean accepted = super.sendKeyEvent(event);
                if (next != null && accepted) {
                    post(() -> {
                        if (current != this || !hasWindowFocus() || !hasFocus() || !boundary.consume(next)) return;
                        getContext().getSystemService(InputMethodManager.class)
                            .updateSelection(ManuscriptWebView.this, next.position, next.position, -1, -1);
                    });
                }
                return accepted;
            }
        };
        return current;
    }
}
