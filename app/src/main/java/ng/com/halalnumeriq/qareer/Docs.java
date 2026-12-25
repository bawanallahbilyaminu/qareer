package ng.com.halalnumeriq.qareer;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;

/** The person's CV and letters, in app-private storage. Other apps read one only when we hand it to them. */
public class Docs extends ContentProvider {
    static final String AUTHORITY = "ng.com.halalnumeriq.qareer.docs";

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "docs");
        d.mkdirs();
        return d;
    }

    /** A file in our folder. Refuses names that could point anywhere else. */
    static File file(Context c, String name) throws IOException {
        if (name == null || name.isEmpty() || name.length() > 120 || name.startsWith(".")
                || name.contains("/") || name.contains("\\") || name.indexOf('\0') >= 0) {
            throw new IOException("bad file name");
        }
        return new File(dir(c), name);
    }

    static Uri uri(String name) {
        return new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(name).build();
    }

    static String mime(String name) {
        int dot = name.lastIndexOf('.');
        String m = dot < 0 ? null
                : MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase());
        return m == null ? "application/octet-stream" : m;
    }

    static byte[] read(File f) throws IOException {
        try (FileInputStream in = new FileInputStream(f)) {
            return Net.readAll(in, 12_000_000);
        }
    }

    /** Writes to a temporary file first, so a phone that dies half way does not lose the old one. */
    static void write(File f, byte[] data) throws IOException {
        File tmp = new File(f.getParentFile(), ".tmp-" + System.nanoTime());
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(data);
            out.getFD().sync();
        }
        if (!tmp.renameTo(f)) {
            tmp.delete();
            throw new IOException("could not save");
        }
    }

    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("read only");
        try {
            return ParcelFileDescriptor.open(file(getContext(), uri.getLastPathSegment()), ParcelFileDescriptor.MODE_READ_ONLY);
        } catch (FileNotFoundException e) {
            throw e;
        } catch (IOException e) {
            throw new FileNotFoundException(e.getMessage());
        }
    }

    @Override public Cursor query(Uri uri, String[] projection, String sel, String[] args, String sort) {
        String[] cols = projection != null ? projection : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(cols, 1);
        try {
            File f = file(getContext(), uri.getLastPathSegment());
            Object[] row = new Object[cols.length];
            for (int i = 0; i < cols.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = f.getName();
                else if (OpenableColumns.SIZE.equals(cols[i])) row[i] = f.length();
            }
            c.addRow(row);
        } catch (IOException ignored) {
            // An unknown name returns no rows.
        }
        return c;
    }

    @Override public String getType(Uri uri) { return mime(String.valueOf(uri.getLastPathSegment())); }
    @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
