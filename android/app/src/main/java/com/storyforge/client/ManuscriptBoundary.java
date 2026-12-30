package com.storyforge.client;

import android.text.InputType;

/** One-shot caret information shared by the WebView UI thread and the IME thread. */
final class ManuscriptBoundary {
    static final class Break {
        final int position;
        Break(int from) {
            // Chromium separates two plain <p> blocks with two UTF-16 line separators.
            position = from + 2;
        }
    }

    private int cursor = -1;
    private Break pending;

    static boolean multiline(int type) {
        int variation = type & InputType.TYPE_MASK_VARIATION;
        return (type & InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_TEXT
            && (variation == InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT || variation == InputType.TYPE_TEXT_VARIATION_NORMAL)
            && (type & InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0;
    }

    synchronized void clear() {
        pending = null;
        cursor = -1;
    }

    synchronized void receive(String value) {
        clear();
        if (value == null || value.isEmpty() || value.length() > 10) return;
        try {
            int parsed = Integer.parseInt(value);
            if (parsed >= 0 && parsed <= Integer.MAX_VALUE - 2) cursor = parsed;
        } catch (NumberFormatException ignored) {
            // Invalid or stale positions leave the normal WebView path in place.
        }
    }

    synchronized void reconcile(int start, int end) {
        if (start != end || start != cursor) clear();
    }

    synchronized Break take(boolean plainEnter) {
        pending = plainEnter && cursor >= 0 ? new Break(cursor) : null;
        cursor = -1;
        return pending;
    }

    synchronized boolean consume(Break candidate) {
        if (candidate == null || pending != candidate) return false;
        pending = null;
        return true;
    }
}
