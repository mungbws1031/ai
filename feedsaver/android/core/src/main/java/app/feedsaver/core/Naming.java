package app.feedsaver.core;

import java.net.URI;
import java.util.Locale;
import java.util.Set;

/** 저장 파일 이름: {ig|th}_{계정}_{코드}_{순번}.{확장자} */
public final class Naming {
    private static final Set<String> KNOWN = Set.of("jpg", "jpeg", "png", "webp", "heic", "mp4", "mov");

    private Naming() {}

    public static String fileName(Post post, String user, int index, Media media) {
        String who = (user == null || user.isEmpty() || user.equals("_")) ? "" : user + "_";
        return String.format(Locale.ROOT, "%s_%s%s_%02d.%s",
                post.platform().prefix, who, post.code(), index, extension(media));
    }

    public static String extension(Media media) {
        String path = "";
        try { path = URI.create(media.url()).getPath(); } catch (RuntimeException ignored) { }
        int dot = path == null ? -1 : path.lastIndexOf('.');
        if (dot >= 0) {
            String ext = path.substring(dot + 1).toLowerCase(Locale.ROOT);
            if (KNOWN.contains(ext)) return ext;
        }
        return media.kind() == Kind.VIDEO ? "mp4" : "jpg";
    }

    public static String mimeType(String fileName) {
        String f = fileName.toLowerCase(Locale.ROOT);
        if (f.endsWith(".mp4")) return "video/mp4";
        if (f.endsWith(".mov")) return "video/quicktime";
        if (f.endsWith(".png")) return "image/png";
        if (f.endsWith(".webp")) return "image/webp";
        if (f.endsWith(".heic")) return "image/heic";
        return "image/jpeg";
    }
}
