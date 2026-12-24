package app.feedsaver.core;

/** 사람이 읽을 오류 메시지. */
public final class Errors {
    private Errors() {}

    public static final String NOT_LOGGED_IN =
            "로그인이 필요해요. 피드세이버 앱을 열어 로그인해 주세요.";
    public static final String PUBLIC_ONLY =
            "로그인 없이 못 받았어요. 비공개 계정이거나 인스타가 막은 것 같아요. 앱에서 로그인하면 받을 수 있어요.";
    public static final String NO_MEDIA =
            "이 게시물에는 사진·영상이 없어요. (글만 있거나, 로그인해야 보이는 게시물일 수 있어요)";
    public static final String UNSUPPORTED =
            "인스타그램 게시물·릴스, 스레드 게시물 링크만 받을 수 있어요.";

    public static final String CHECKPOINT =
            "인스타가 본인 확인을 요구해요. 인스타 앱에서 확인을 마친 뒤 피드세이버에서 다시 로그인해 주세요.";
    public static final String API_EMPTY =
            "인스타가 게시물 정보를 주지 않았어요. 잠시 뒤 다시 해 보고, 계속 안 되면 다시 로그인해 주세요.";

    public static final String SHARE_LINK =
            "공유 링크에서 게시물을 찾지 못했어요. 인스타에서 '링크 복사'로 받은 주소를 앱에 붙여넣어 주세요.";

    public static final String THREADS_SHARE_LINK =
            "공유 링크에서 스레드 게시물을 찾지 못했어요. 삭제됐거나 스레드가 잠시 막은 것일 수 있어요.";
    public static final String THREADS_LOGIN =
            "로그인해야 볼 수 있는 스레드 게시물이에요. 앱에서 스레드에 로그인한 뒤 다시 해 주세요.";
    public static final String THREADS_STILL_HIDDEN =
            "로그인한 상태로도 스레드가 이 게시물을 보여주지 않아요. 앱에서 스레드의 [다시 로그인]을 눌러 로그인을 확인해 보세요. 그래도 안 되면 비공개이거나 나이·지역 제한이 걸린 글일 수 있어요.";
    public static final String THREADS_FAILED =
            "스레드가 게시물 정보를 주지 않았어요. 잠시 뒤 다시 해 보고, 계속 안 되면 오류를 복사해 보내 주세요.";

    public static String forHttp(int code) {
        if (code == 401 || code == 403) return "로그인이 만료됐어요. 피드세이버 앱에서 다시 로그인해 주세요.";
        if (code == 404) return "게시물을 찾을 수 없어요. 삭제됐거나 비공개일 수 있어요.";
        if (code == 429) return "요청이 너무 많다고 막혔어요. 잠시(10분 이상) 뒤에 다시 해 주세요.";
        return "서버 오류가 났어요 (HTTP " + code + "). 잠시 뒤 다시 해 주세요.";
    }
}
