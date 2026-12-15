package com.storyforge.client;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** The asset is generated from the web application's six-column translation table. */
public final class ClientLanguage {
    private static JSONObject resources;
    private static String locale;
    private static final Pattern PARAMETER = Pattern.compile("[A-Za-z][A-Za-z0-9_]*");
    private ClientLanguage() {}
    private static synchronized JSONObject resources(Context context) {
        if (resources != null) return resources;
        try (InputStream input = context.getAssets().open("storyforge-native-locales.json")) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192]; int count;
            while ((count = input.read(buffer)) != -1) bytes.write(buffer, 0, count);
            resources = new JSONObject(bytes.toString("UTF-8"));
            return resources;
        } catch (Exception error) { throw new IllegalStateException("Client language resources unavailable", error); }
    }
    private static boolean allowed(Context context, String value, boolean preview) {
        if (value == null) return false;
        try {
            JSONObject metadata = resources(context).getJSONObject("catalog").getJSONObject(value);
            return metadata.getBoolean("ready") || BuildConfig.DEBUG && preview;
        } catch (Exception error) { return false; }
    }
    public static synchronized String getSavedLocale(Context context) {
        String saved = context.getSharedPreferences("storyforge-client-language", Context.MODE_PRIVATE).getString("locale", null);
        return allowed(context, saved, BuildConfig.DEBUG) ? saved : null;
    }
    public static synchronized String getLocale(Context context) {
        if (locale != null) return locale;
        locale = getSavedLocale(context);
        if (locale != null) return locale;
        String system = Locale.getDefault().getLanguage();
        if (system.equals("zh")) system = "zh-CN";
        locale = allowed(context, system, false) ? system : allowed(context, "en", false) ? "en" : "zh-CN";
        return locale;
    }
    public static synchronized void setLocale(Context context, String next, boolean preview) {
        if (!allowed(context, next, preview)) throw new IllegalArgumentException("Unsupported client locale");
        locale = next;
        context.getSharedPreferences("storyforge-client-language", Context.MODE_PRIVATE).edit().putString("locale", next).apply();
    }
    public static String text(Context context, String key) { return text(context, key, new HashMap<>()); }
    public static String text(Context context, String key, String parameter, String value) {
        Map<String, String> params = new HashMap<>(); params.put(parameter, value);
        return text(context, key, params);
    }
    public static synchronized String text(Context context, String key, Map<String, String> params) {
        try {
            String message = resources(context).getJSONObject("messages").getJSONObject(getLocale(context)).getString(key);
            return formatMessage(message, params);
        } catch (Exception error) { throw new IllegalStateException("Invalid client language message: " + key, error); }
    }
    static String formatMessage(String message, Map<String, String> params) {
            if (message == null || message.trim().isEmpty()) throw new IllegalArgumentException("Empty client message");
            StringBuilder output = new StringBuilder(); Set<String> used = new HashSet<>();
            for (int i = 0; i < message.length();) {
                if (message.startsWith("{{", i) || message.startsWith("}}", i)) { output.append(message.charAt(i)); i += 2; continue; }
                if (message.charAt(i) == '{') {
                    int end = message.indexOf('}', i + 1);
                    if (end < 0) throw new IllegalArgumentException("Invalid client message parameter");
                    String parameter = message.substring(i + 1, end);
                    if (!PARAMETER.matcher(parameter).matches() || !params.containsKey(parameter) || params.get(parameter) == null) throw new IllegalArgumentException("Missing client message parameter");
                    used.add(parameter); output.append(params.get(parameter)); i = end + 1;
                } else {
                    if (message.charAt(i) == '}') throw new IllegalArgumentException("Invalid client message brace");
                    output.append(message.charAt(i++));
                }
            }
            if (!used.equals(params.keySet())) throw new IllegalArgumentException("Unexpected client message parameter");
            return output.toString();
    }
}
