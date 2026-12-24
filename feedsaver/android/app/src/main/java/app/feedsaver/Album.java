package app.feedsaver;

import android.content.ActivityNotFoundException;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Size;
import app.feedsaver.core.Kind;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/** 이 앱이 저장한 사진·영상을 화면에 보여 준다. 자기가 저장한 파일이라 권한이 필요 없다. */
final class Album {
    record Item(Uri uri, boolean video, Bitmap thumb) {}

    private record Row(Uri uri, boolean video, long added, long id) {}

    private Album() {}

    /** 최근에 저장한 것부터 최대 count 개. 화면 꾸미기용이라 실패하면 빈 목록. */
    static List<Item> recent(Context c, int count) {
        List<Row> rows = new ArrayList<>();
        try {
            for (Kind kind : Kind.values()) {
                Uri base = Saver.collection(kind);
                String[] cols = {MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DATE_ADDED};
                try (Cursor cur = c.getContentResolver().query(base, cols,
                        MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[]{Saver.FOLDER},
                        MediaStore.MediaColumns.DATE_ADDED + " DESC, " + MediaStore.MediaColumns._ID + " DESC")) {
                    for (int i = 0; cur != null && i < count && cur.moveToNext(); i++) {
                        rows.add(new Row(ContentUris.withAppendedId(base, cur.getLong(0)), kind == Kind.VIDEO,
                                cur.getLong(1), cur.getLong(0)));
                    }
                }
            }
        } catch (RuntimeException e) {
            return List.of();
        }
        rows.sort((a, b) -> a.added != b.added ? Long.compare(b.added, a.added) : Long.compare(b.id, a.id));
        List<Item> items = new ArrayList<>();
        for (Row r : rows.subList(0, Math.min(count, rows.size()))) items.add(item(c, r.uri, r.video));
        return items;
    }

    static Item item(Context c, Uri uri, boolean video) {
        Bitmap thumb = null;
        try {
            thumb = c.getContentResolver().loadThumbnail(uri, new Size(480, 480), null);
        } catch (IOException | RuntimeException e) {
            // 미리보기를 못 만들면 그림으로 대신한다. 저장된 파일은 그대로 있다.
        }
        return new Item(uri, video, thumb);
    }

    static void open(Context c, Item item) {
        try {
            c.startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(item.uri(), item.video() ? "video/*" : "image/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            android.widget.Toast.makeText(c, "사진을 열 앱이 없어요.", android.widget.Toast.LENGTH_SHORT).show();
        }
    }
}
