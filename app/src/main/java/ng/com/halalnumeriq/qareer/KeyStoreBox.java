package ng.com.halalnumeriq.qareer;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the person's AI key encrypted with a key that never leaves the phone's secure storage. */
final class KeyStoreBox {
    private static final String ALIAS = "qareer-ai-key";
    private final SharedPreferences prefs;

    KeyStoreBox(Context c) { prefs = c.getSharedPreferences("box", Context.MODE_PRIVATE); }

    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey(ALIAS, null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    // One key per AI service. Google came first, so its key keeps the plain names.
    private static String name(String what, String who) { return "google".equals(who) ? what : what + "-" + who; }

    /** Some phones' secure storage fails once and then works, so a failed save is tried again with a new key. */
    void save(String who, String value) throws Exception {
        for (int i = 0; ; i++) {
            try { put(who, value); return; } catch (Exception e) {
                if (i == 2) throw e;
                Thread.sleep(400);
                // A new phone key would make the other saved AI keys unreadable, so it is only replaced when there are none.
                if (others(who)) continue;
                try { KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null); ks.deleteEntry(ALIAS); } catch (Exception x) { /* tried again below */ }
            }
        }
    }

    private boolean others(String who) {
        for (String k : prefs.getAll().keySet()) if (k.startsWith("data") && !k.equals(name("data", who))) return true;
        return false;
    }

    private void put(String who, String value) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        byte[] data = c.doFinal(value.getBytes(StandardCharsets.UTF_8));
        prefs.edit().putString(name("iv", who), Base64.encodeToString(c.getIV(), Base64.NO_WRAP))
                .putString(name("data", who), Base64.encodeToString(data, Base64.NO_WRAP)).apply();
    }

    boolean has(String who) { return prefs.contains(name("data", who)); }

    void clear() { prefs.edit().clear().apply(); }

    void clear(String who) { prefs.edit().remove(name("iv", who)).remove(name("data", who)).apply(); }

    /** The saved key, or null when there is none or the phone's secure storage was reset. */
    String load(String who) {
        for (int i = 0; has(who) && i < 3; i++) {
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(prefs.getString(name("iv", who), ""), Base64.NO_WRAP)));
                return new String(c.doFinal(Base64.decode(prefs.getString(name("data", who), ""), Base64.NO_WRAP)), StandardCharsets.UTF_8);
            } catch (AEADBadTagException e) { // the phone's own key is gone, so what we saved can never be read
                clear(who);
                return null;
            } catch (Exception e) { // a passing fault: keep what is saved and look again
                try { Thread.sleep(300); } catch (InterruptedException x) { return null; }
            }
        }
        return null;
    }
}
