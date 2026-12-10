package com.storyforge.client;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.json.JSONObject;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import static org.junit.Assume.assumeNoException;

@RunWith(AndroidJUnit4.class)
public class ClientStorageTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        AtomicReference<String> result = new AtomicReference<>();
        CountDownLatch done = new CountDownLatch(1);
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, value -> { result.set(value); done.countDown(); }));
        assertTrue("WebView evaluation timed out", done.await(10, TimeUnit.SECONDS));
        return result.get();
    }
    private void awaitTrue(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        for (int i = 0; i < 120; i++) {
            if ("true".equals(evaluate(scenario, script))) return;
            Thread.sleep(500);
        }
        fail("Client did not reach expected state: " + script);
    }
    private void ready(ActivityScenario<MainActivity> scenario) throws Exception {
        awaitTrue(scenario, "!!document.querySelector('#root button')");
        assertEquals("\"https://localhost\"", evaluate(scenario, "location.origin"));
        assertEquals("false", evaluate(scenario, "document.body.innerText.includes('StoryForge 无法启动')"));
        assertEquals("true", evaluate(scenario, "Capacitor.isPluginAvailable('StoryForgeHttp') && Capacitor.isPluginAvailable('ClientUpdate') && Capacitor.isPluginAvailable('StoryForgeFiles')"));
    }
    @Test public void bundledAppBootsAndRetainsLocalStorageAndDatabaseAcrossWindows() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            ready(scenario);
            evaluate(scenario, "localStorage.removeItem('storyforge-client-agreement-v1'); window.__consentReloadPending = true; location.reload(); true");
            awaitTrue(scenario, "!window.__consentReloadPending && !!document.querySelector('#root button')");
            assertEquals("true", evaluate(scenario, "!Array.from(document.querySelectorAll('button')).some(b => b.textContent === '同意协议并继续')"));
            assertEquals("true", evaluate(scenario, "localStorage.getItem('storyforge-client-agreement-v1') === null"));
            assertEquals("true", evaluate(scenario, "JSON.parse(localStorage.getItem('storyforge-client-observability-v1'))?.analytics !== true && JSON.parse(localStorage.getItem('storyforge-client-observability-v1'))?.errors !== true"));
            evaluate(scenario, "localStorage.setItem('native-client-probe', 'preserved'); window.__probe = false; var r = indexedDB.open('native-client-probe', 1); r.onupgradeneeded = () => r.result.createObjectStore('values'); r.onsuccess = () => { var t = r.result.transaction('values', 'readwrite'); t.objectStore('values').put('manuscript-probe', 'sample'); t.oncomplete = () => { r.result.close(); window.__probe = true; }; }; true");
            awaitTrue(scenario, "window.__probe === true");
            evaluate(scenario, "window.__blocked = false; fetch('http://example.com/v1').catch(() => { window.__blocked = true; }); true");
            awaitTrue(scenario, "window.__blocked === true");
        }
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            ready(scenario);
            assertEquals("true", evaluate(scenario, "localStorage.getItem('storyforge-client-agreement-v1') === null"));
            assertEquals("\"preserved\"", evaluate(scenario, "localStorage.getItem('native-client-probe')"));
            evaluate(scenario, "window.__read = null; var r = indexedDB.open('native-client-probe', 1); r.onsuccess = () => { var q = r.result.transaction('values').objectStore('values').get('sample'); q.onsuccess = () => { window.__read = q.result; r.result.close(); }; }; true");
            awaitTrue(scenario, "window.__read === 'manuscript-probe'");
        }
    }

    @Test public void remoteMcpPairingFromNativeLogin() throws Exception {
        JSONObject fixture;
        try (InputStream input = InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("mcp-relay-fixture.json")) {
            fixture = new JSONObject(new String(input.readAllBytes(), StandardCharsets.UTF_8));
        } catch (FileNotFoundException missingFixture) {
            assumeNoException("Run the isolated Android MCP workflow to provision the test relay", missingFixture);
            return;
        }
        final String region = "document.querySelector('section[aria-label=\"StoryForge MCP\"]')";
        final String authorize = "Array.from(" + region + ".querySelectorAll('button')).find(button => ['授权管理本机登录','Authorize local account actions'].includes(button.textContent.trim()))";
        final String revoke = "Array.from(" + region + ".querySelectorAll('button')).find(button => ['撤销连接','Revoke connection'].includes(button.textContent.trim()))";
        final String approval = "document.querySelector('dialog[aria-label=\"StoryForge MCP 操作确认\"],dialog[aria-label=\"StoryForge MCP approval\"]')";
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            ready(scenario);
            awaitTrue(scenario, "!!" + region + "?.querySelector('input[type=url]')");
            assertEquals("true", evaluate(scenario, "isSecureContext && !!document.querySelector('input[type=email]')"));
            evaluate(scenario, "window.__androidMcpProbe='pending';fetch(" + JSONObject.quote(fixture.getString("statusUrl"))
                + ",{mode:'cors',credentials:'omit',cache:'no-store'})"
                + ".then(response=>{window.__androidMcpProbe=String(response.status)},error=>{window.__androidMcpProbe=error.name});true");
            awaitTrue(scenario, "window.__androidMcpProbe !== 'pending'");
            assertEquals("Native HTTPS must supply the WebView origin to the relay fixture", "\"200\"", evaluate(scenario, "window.__androidMcpProbe"));
            assertEquals("true", evaluate(scenario, "(function(){const region=" + region + ";"
                + "const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;"
                + "for (const [type,value] of [['url'," + JSONObject.quote(fixture.getString("url")) + "],['password',"
                + JSONObject.quote(fixture.getString("code")) + "]]){const field=region.querySelector('input[type='+type+']');"
                + "set.call(field,value);field.dispatchEvent(new Event('input',{bubbles:true}));}return true;})()"));
            awaitTrue(scenario, "Boolean(" + authorize + " && !(" + authorize + ").disabled)");
            assertEquals("true", evaluate(scenario, "(" + authorize + ").click();true"));
            final String status = region + ".querySelector('[role=status]')?.textContent?.trim() || ''";
            awaitTrue(scenario, "Boolean(" + revoke + ") || /远程配对失败|Remote pairing failed|连接已断开|connection ended/.test(" + status + ")");
            assertEquals("Pairing state: " + evaluate(scenario, status), "true", evaluate(scenario, "Boolean(" + revoke + ")"));
            awaitTrue(scenario, "!!" + approval);
            assertEquals("true", evaluate(scenario, "Array.from(" + approval + ".querySelectorAll('button'))"
                + ".find(button=>['确认执行','Confirm action'].includes(button.textContent.trim())).click();true"));
            evaluate(scenario, "window.__androidMcpSettled=false;(async()=>{for(let retry=0;retry<90;retry++){"
                + "try{const response=await fetch(" + JSONObject.quote(fixture.getString("statusUrl")) + ",{mode:'cors',credentials:'omit',cache:'no-store'});"
                + "if(response.ok&&(await response.json()).settled){window.__androidMcpSettled=true;return;}}catch{}"
                + "await new Promise(resolve=>setTimeout(resolve,500));}})();true");
            awaitTrue(scenario, "window.__androidMcpSettled === true");
            assertEquals("true", evaluate(scenario, "(" + revoke + ").click();true"));
            awaitTrue(scenario, "Boolean(" + authorize + ")");
            assertEquals("true", evaluate(scenario, "!!document.querySelector('input[type=email]')"));
        }
    }
}
