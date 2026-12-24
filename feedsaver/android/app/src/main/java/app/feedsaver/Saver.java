package app.feedsaver;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import app.feedsaver.core.Kind;
import app.feedsaver.core.Media;
import app.feedsaver.core.Naming;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Post;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

/** 사진 폴더(Pictures/FeedSaver)에 저장 → 갤러리 'FeedSaver' 앨범에 보인다. 저장 권한 불필요(안드로이드 10+). */
final class Saver {
    static final String FOLDER = Environment.DIRECTORY_PICTURES + "/FeedSaver/";

    interface Progress {
        void on(int done, int total);
    }

    record Saved(Uri uri, boolean video) {}

    static final class Result {
        int saved;
        int skipped;
        final List<Saved> files = new ArrayList<>();
    }

    private final Context c;
    private final String ua;

    Saver(Context c) {
        this.c = c;
        this.ua = Session.userAgent(c);
    }

    Result saveAll(Post post, Parsed parsed, Progress progress) throws IOException {
        Result r = new Result();
        int total = parsed.media().size();
        for (int i = 0; i < total; i++) {
            Media m = parsed.media().get(i);
            String name = Naming.fileName(post, parsed.user() != null ? parsed.user() : post.user(), i + 1, m);
            Uri uri = find(m.kind(), name);
            if (uri != null) {
                r.skipped++;
            } else {
                uri = save(m, name, parsed.caption());
                r.saved++;
            }
            r.files.add(new Saved(uri, m.kind() == Kind.VIDEO));
            progress.on(i + 1, total);
        }
        return r;
    }

    static Uri collection(Kind kind) {
        return kind == Kind.VIDEO
                ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
    }

    /** 이미 저장한 파일의 주소. 없으면 null. */
    private Uri find(Kind kind, String name) {
        String[] cols = {MediaStore.MediaColumns._ID};
        String where = MediaStore.MediaColumns.DISPLAY_NAME + "=? AND "
                + MediaStore.MediaColumns.RELATIVE_PATH + "=?";
        try (Cursor cur = c.getContentResolver().query(collection(kind), cols, where,
                new String[]{name, FOLDER}, null)) {
            return cur != null && cur.moveToFirst()
                    ? ContentUris.withAppendedId(collection(kind), cur.getLong(0)) : null;
        }
    }

    private Uri save(Media m, String name, String caption) throws IOException {
        ContentResolver cr = c.getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, Naming.mimeType(name));
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, FOLDER);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        if (caption != null && !caption.isEmpty()) {
            v.put(m.kind() == Kind.VIDEO ? MediaStore.Video.Media.DESCRIPTION : MediaStore.Images.Media.DESCRIPTION,
                    caption.length() > 500 ? caption.substring(0, 500) : caption);
        }
        Uri uri = cr.insert(collection(m.kind()), v);
        if (uri == null) throw new IOException("갤러리에 파일을 만들 수 없어요");

        HttpURLConnection con = (HttpURLConnection) new URL(m.url()).openConnection();
        con.setConnectTimeout(20_000);
        con.setReadTimeout(60_000);
        con.setRequestProperty("User-Agent", ua);
        try (InputStream in = con.getInputStream(); OutputStream out = cr.openOutputStream(uri)) {
            if (out == null) throw new IOException("갤러리 파일을 열 수 없어요");
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        } catch (IOException e) {
            cr.delete(uri, null, null);   // 반쯤 받은 파일은 지운다
            throw e;
        } finally {
            con.disconnect();
        }
        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        cr.update(uri, done, null, null);
        return uri;
    }
}
