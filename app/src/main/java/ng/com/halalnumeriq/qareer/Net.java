package ng.com.halalnumeriq.qareer;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** The only places the app itself talks to: public job lists, the AI services the person connected with their own key,
 * GitHub for new versions, and the daily count of phones (opened). */
final class Net {
    private static final Set<String> JOB_HOSTS = new HashSet<>(Arrays.asList(
            "www.myjobmag.com", "www.hotnigerianjobs.com", "ngojobsite.com", "boards-api.greenhouse.io", "jobicy.com"));
    private static final String AI = "https://generativelanguage.googleapis.com/v1beta/models";

    /** Services that all speak the same way ("chat completions"). */
    private static final Map<String, String> CHAT = new HashMap<>();
    static {
        CHAT.put("groq", "https://api.groq.com/openai/v1");
        CHAT.put("mistral", "https://api.mistral.ai/v1");
        CHAT.put("openrouter", "https://openrouter.ai/api/v1");
    }

    /** The paid one has its own way of speaking. */
    private static final String CLAUDE_HOST = "api.anthropic.com", CLAUDE = "https://" + CLAUDE_HOST + "/v1", BEARER = "Authorization";

    private Net() { }

    static boolean known(String who) { return "google".equals(who) || "anthropic".equals(who) || CHAT.containsKey(who); }

    static JSONObject jobs(String address) throws Exception {
        URL u = new URL(address);
        if (!"https".equals(u.getProtocol()) || !JOB_HOSTS.contains(u.getHost()) || (u.getPort() != -1 && u.getPort() != 443)) {
            throw new IOException("host not allowed");
        }
        return send(u, null, null, 30_000);
    }

    /** What the newest released version is. Says nothing about the person or the phone. */
    static JSONObject newest() throws Exception {
        return send(new URL("https://api.github.com/repos/bawanallahbilyaminu/qareer/releases/latest"), null, null, 30_000);
    }

    /** Says that the app was opened today, for counting phones. This is everything that is sent; docs/privacy.md lists it. */
    static JSONObject opened(String once, String version, boolean first, boolean week, boolean month) throws Exception {
        JSONObject o = new JSONObject().put("id", once).put("version", version).put("first", first).put("week", week).put("month", month);
        return send(new URL("https://bgod.dev/api/v1/apps/qareer/opens"), o.toString(), null, 30_000);
    }

    static JSONObject models(String who, String key) throws Exception {
        if ("anthropic".equals(who)) return send(new URL(CLAUDE + "/models?limit=1000"), null, key, 30_000, "x-api-key");
        if (!"google".equals(who)) {
            if ("openrouter".equals(who)) { // its model list is open to everyone, so the key is checked first
                JSONObject r = send(new URL(CHAT.get(who) + "/key"), null, key, 30_000, BEARER);
                if (r.getInt("status") != 200) return r;
            }
            return send(new URL(CHAT.get(who) + "/models"), null, key, 30_000, BEARER);
        }
        return send(new URL(AI + "?pageSize=200"), null, key, 30_000);
    }

    static JSONObject generate(String who, String model, String body, String key) throws Exception {
        if ("anthropic".equals(who)) return send(new URL(CLAUDE + "/messages"), body, key, 180_000, "x-api-key");
        if (!"google".equals(who)) return send(new URL(CHAT.get(who) + "/chat/completions"), body, key, 90_000, BEARER);
        if (!model.matches("[a-z0-9.\\-]{3,60}")) throw new IOException("bad model name");
        return send(new URL(AI + "/" + model + ":generateContent"), body, key, 90_000);
    }

    private static JSONObject send(URL u, String body, String key, int timeout) throws Exception {
        return send(u, body, key, timeout, "x-goog-api-key");
    }

    private static JSONObject send(URL u, String body, String key, int timeout, String header) throws Exception {
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        try {
            c.setConnectTimeout(20_000);
            c.setReadTimeout(timeout);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept", "application/json, text/html, application/rss+xml");
            // Says honestly what is asking. The plain Java name is refused by some job sites.
            if (key == null) c.setRequestProperty("User-Agent", "Qareer (Android app; reads public job lists for its own user)");
            else {
                c.setRequestProperty(header, BEARER.equals(header) ? "Bearer " + key : key);
                c.setRequestProperty("User-Agent", "Qareer");
                if (CLAUDE_HOST.equals(u.getHost())) c.setRequestProperty("anthropic-version", "2026-10-21");
            }
            if (body != null) {
                byte[] data = body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setFixedLengthStreamingMode(data.length);
                try (OutputStream out = c.getOutputStream()) { out.write(data); }
            }
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            String text = in == null ? "" : new String(readAll(in, 6_000_000), StandardCharsets.UTF_8);
            return new JSONObject().put("status", status).put("body", text);
        } finally {
            c.disconnect();
        }
    }

    static byte[] readAll(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) throw new IOException("too big");
        }
        return out.toByteArray();
    }
}
