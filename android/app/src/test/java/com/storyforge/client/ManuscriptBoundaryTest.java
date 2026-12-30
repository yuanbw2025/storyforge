package com.storyforge.client;

import android.text.InputType;
import org.junit.Test;
import static org.junit.Assert.*;

public class ManuscriptBoundaryTest {
    private final ManuscriptBoundary boundary = new ManuscriptBoundary();

    @Test public void onlyMultilineEditorsCanPublish() {
        int text = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE;
        assertTrue(ManuscriptBoundary.multiline(text | InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT));
        assertFalse(ManuscriptBoundary.multiline(InputType.TYPE_CLASS_TEXT));
        assertFalse(ManuscriptBoundary.multiline(text | InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD));
        assertFalse(ManuscriptBoundary.multiline(InputType.TYPE_CLASS_NUMBER));
    }

    @Test public void survivesKeyboardRebindAndAdvancesOnce() {
        boundary.receive("47202");
        for (int i = 0; i < 3; ++i) boundary.reconcile(47202, 47202);
        ManuscriptBoundary.Break next = boundary.take(true);
        assertEquals(47204, next.position);
        assertTrue(boundary.consume(next));
        assertFalse(boundary.consume(next));
        assertNull(boundary.take(true));
    }

    @Test public void aNewerSelectionOrCompositionInvalidatesEvenQueuedNotifications() {
        boundary.receive("10");
        ManuscriptBoundary.Break old = boundary.take(true);
        boundary.receive("10");
        ManuscriptBoundary.Break newer = boundary.take(true);
        assertFalse(boundary.consume(old));
        assertTrue(boundary.consume(newer));
        boundary.receive("0");
        ManuscriptBoundary.Break empty = boundary.take(true);
        assertEquals(2, empty.position);
        boundary.clear();
        assertFalse(boundary.consume(empty));
    }

    @Test public void fallBackOnMismatchesOrNonEnterKeys() {
        boundary.receive("12");
        boundary.reconcile(12, 13);
        assertNull(boundary.take(true));
        boundary.receive("12");
        boundary.reconcile(10, 10);
        assertNull(boundary.take(true));
        boundary.receive("12");
        assertNull(boundary.take(false));
        assertNull(boundary.take(true));
        for (String bad : new String[]{null, "", "x", "-1", "2147483646", "9999999999999"}) {
            boundary.receive("12");
            boundary.receive(bad);
            assertNull(boundary.take(true));
        }
    }
}
