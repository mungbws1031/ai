package app.feedsaver;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import app.feedsaver.core.Errors;
import app.feedsaver.core.Links;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Platform;
import app.feedsaver.core.Post;
import app.feedsaver.core.Report;
import java.util.ArrayList;
import java.util.List;

/** 인스타·스레드 '공유' → 피드세이버로 저장. 아래쪽 작은 창으로 진행 상황을 보여 주고 끝나면 닫힌다. */
public class ShareActivity extends Activity {
    private final Handler main = new Handler(Looper.getMainLooper());
    private Ui ui;
    private TextView title, status;
    private ProgressBar bar;
    private Prints prints;
    private FrameLayout.LayoutParams frontPlace;
    private Button openApp, copy;
    private String shared;
    private volatile String resolved;   // 공유 주소를 풀어서 찾은 게시물 주소

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ui = new Ui(this);
        buildSheet();

        String text = getIntent().getStringExtra(Intent.EXTRA_TEXT);
        shared = text;
        Post post = Links.parse(text);
        String share = post == null ? Links.shareUrl(text) : null;
        if (post == null && share == null) {
            fail(Errors.UNSUPPORTED);
            return;
        }
        title.setText((post == null ? share.startsWith(Session.IG) : post.platform() == Platform.INSTAGRAM) ? "인스타그램에서 받는 중" : "스레드에서 받는 중");
        new Thread(() -> run(share == null ? text : null, share), "feedsaver-download").start();
    }

    /** share 가 있으면 먼저 진짜 게시물 주소로 바꾼다. */
    private void run(String text, String share) {
        try {
            String link = share == null ? text : Fetcher.resolveShare(this, share);
            if (share != null) resolved = link;
            Post post = Links.parse(link);
            Parsed parsed = new Fetcher(this, Links.isReel(link)).fetch(post);
            if (parsed.media().isEmpty()) {
                post(() -> fail(Errors.NO_MEDIA));
                return;
            }
            int total = parsed.media().size();
            post(() -> {
                bar.setIndeterminate(false);
                bar.setMax(total);
                status.setText(total + "개 중 0개 저장했어요");
            });
            Saver.Result r = new Saver(this).saveAll(post, parsed, (done, all) -> post(() -> {
                bar.setProgress(done);
                status.setText(all + "개 중 " + done + "개 저장했어요");
                prints.sink((float) done / all, true);
            }));
            List<Album.Item> items = new ArrayList<>();
            for (Saver.Saved f : r.files.subList(0, Math.min(3, r.files.size()))) {
                items.add(Album.item(this, f.uri(), f.video()));
            }
            post(() -> done(r, items));
        } catch (Fetcher.FetchException e) {
            post(() -> fail(e.getMessage()));
        } catch (Exception e) {
            post(() -> fail(Report.problem(e)));
        }
    }

    private void done(Saver.Result r, List<Album.Item> items) {
        LastError.clear(this);
        bar.setVisibility(View.GONE);
        title.setText(r.saved > 0 ? "저장했어요" : "이미 저장한 게시물이에요");
        String msg = r.saved > 0 ? "갤러리의 FeedSaver 앨범에 " + r.saved + "개를 담았어요."
                : "갤러리의 FeedSaver 앨범에 " + r.skipped + "개가 있어요.";
        if (r.saved > 0 && r.skipped > 0) msg += "\n이미 있던 " + r.skipped + "개는 건너뛰었어요.";
        status.setText(msg);
        prints.show(items);
        prints.popUp();
        main.postDelayed(this::finish, 2600);
    }

    private void fail(String message) {
        bar.setVisibility(View.GONE);
        prints.setVisibility(View.GONE);
        frontPlace.topMargin = 0;
        title.setText("저장하지 못했어요");
        status.setText(withSmallDiagnosis(message));
        LastError.save(this, shared, resolved == null ? message : message + "\n[찾은 게시물: " + resolved + "]");
        copy.setVisibility(View.VISIBLE);
        openApp.setVisibility(message != null && message.contains("로그인")
                ? View.VISIBLE : View.GONE);
    }

    /** 안내문이 먼저 읽히도록 [진단: …] 줄은 작게 쓴다. */
    private static CharSequence withSmallDiagnosis(String message) {
        SpannableString s = new SpannableString(String.valueOf(message));
        int at = s.toString().indexOf("[진단:");
        if (at >= 0) s.setSpan(new RelativeSizeSpan(0.82f), at, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return s;
    }

    private void post(Runnable r) {
        main.post(() -> {
            if (!isFinishing() && !isDestroyed()) r.run();
        });
    }

    private void buildSheet() {
        Window w = getWindow();
        w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        w.setGravity(Gravity.BOTTOM);
        WindowManager.LayoutParams lp = w.getAttributes();
        lp.y = ui.dp(12);
        w.setAttributes(lp);

        // 창 전체가 사진 봉투다. 위로 나온 사진이 받는 만큼 봉투 속으로 들어간다.
        FrameLayout outer = new FrameLayout(this);
        outer.setPadding(ui.dp(12), 0, ui.dp(12), 0);
        prints = new Prints(this, ui, 104);
        outer.addView(prints, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(170)));

        LinearLayout front = ui.column(24, 24);
        front.setPadding(ui.dp(24), ui.dp(44), ui.dp(24), ui.dp(24));
        front.setBackground(new Pocket(ui.pocket, ui.dp(28), ui.dp(10), ui.dp(26)));
        front.setClickable(true);
        frontPlace = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        frontPlace.topMargin = ui.dp(104);
        outer.addView(front, frontPlace);

        title = ui.title("받는 중", 23, Ui.NAVY);
        front.addView(title);
        status = ui.text("게시물을 찾고 있어요", 15, Ui.NAVY_SOFT, false);
        front.addView(status, ui.matchWrap(6));

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setIndeterminate(true);
        bar.setIndeterminateTintList(ColorStateList.valueOf(Ui.NAVY));
        bar.setProgressTintList(ColorStateList.valueOf(Ui.NAVY));
        bar.setProgressBackgroundTintList(ColorStateList.valueOf(Ui.NAVY));
        front.addView(bar, ui.matchWrap(12));

        // 실패했을 때 가장 먼저 누를 버튼
        copy = ui.primary("오류 복사");
        copy.setVisibility(View.GONE);
        copy.setOnClickListener(v -> LastError.copy(this));
        front.addView(copy, ui.matchWrap(18));

        LinearLayout row = new LinearLayout(this);
        row.setBaselineAligned(false);
        openApp = ui.secondary("앱 열어 로그인", Ui.NAVY, 0x661B2440);
        openApp.setPadding(ui.dp(8), 0, ui.dp(8), 0);
        openApp.setVisibility(View.GONE);
        openApp.setOnClickListener(v -> {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });
        LinearLayout.LayoutParams gap = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.7f);
        gap.rightMargin = ui.dp(8);
        row.addView(openApp, gap);
        Button close = ui.secondary("닫기", Ui.NAVY, 0x661B2440);
        close.setOnClickListener(v -> finish());
        row.addView(close, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        front.addView(row, ui.matchWrap(14));

        setContentView(outer);
    }
}
