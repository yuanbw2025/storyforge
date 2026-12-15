package com.storyforge.client;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.junit.Test;
import static org.junit.Assert.*;

public class ClientLanguageTest {
    @Test public void completeMessagesKeepParameterValuesLiteral() {
        assertEquals("Download StoryForge 4.0.1?", ClientLanguage.formatMessage("Download StoryForge {version}?", Collections.singletonMap("version", "4.0.1")));
        assertEquals("{reference}: 作者 {{folder}} $& <script>", ClientLanguage.formatMessage("{{reference}}: {folder}", Collections.singletonMap("folder", "作者 {{folder}} $& <script>")));
    }
    @Test public void missingOrAdditionalParametersAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> ClientLanguage.formatMessage("Version {version}", Collections.emptyMap()));
        Map<String, String> params = new HashMap<>(); params.put("version", "4.0.1"); params.put("extra", "x");
        assertThrows(IllegalArgumentException.class, () -> ClientLanguage.formatMessage("Version {version}", params));
    }
    @Test public void invalidMessageSyntaxIsRejected() {
        for (String value : new String[] { "Version {version", "Version }", "Version {bad-name}", "" }) {
            assertThrows(IllegalArgumentException.class, () -> ClientLanguage.formatMessage(value, Collections.singletonMap("version", "4.0.1")));
        }
    }
}
