package app.feedsaver;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import app.feedsaver.core.Errors;
import app.feedsaver.core.Links;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Platform;
import app.feedsaver.core.Post;
import app.feedsaver.core.Report;

/** 인스타·스레드 '공유' → 피드세이버로 저장. 아래쪽 작은 창으로 진행 상황을 보여 주고 끝나면 닫힌다. */
public class ShareActivity extends Activity {
    private final Handler main = new Handler(Looper.getMainLooper());
    private Ui ui;
    private TextView title, status;
    private ProgressBar bar;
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
                status.setText("0 / " + total + "개 저장 중…");
            });
            Saver.Result r = new Saver(this).saveAll(post, parsed, (done, all) -> post(() -> {
                bar.setProgress(done);
                status.setText(done + " / " + all + "개 저장 중…");
            }));
            post(() -> done(r));
        } catch (Fetcher.FetchException e) {
            post(() -> fail(e.getMessage()));
        } catch (Exception e) {
            post(() -> fail(Report.problem(e)));
        }
    }

    private void done(Saver.Result r) {
        LastError.clear(this);
        bar.setProgress(bar.getMax());
        title.setText("✓ 저장했어요");
        title.setTextColor(ui.ok);
        String msg = r.saved + "개를 갤러리 › FeedSaver 앨범에 저장했어요.";
        if (r.skipped > 0) msg += "\n이미 있던 " + r.skipped + "개는 건너뛰었어요.";
        status.setText(msg);
        main.postDelayed(this::finish, 1800);
    }

    private void fail(String message) {
        bar.setVisibility(android.view.View.GONE);
        title.setText("저장하지 못했어요");
        title.setTextColor(ui.warn);
        status.setText(message);
        LastError.save(this, shared, resolved == null ? message : message + "\n[찾은 게시물: " + resolved + "]");
        copy.setVisibility(android.view.View.VISIBLE);
        openApp.setVisibility(message != null && message.contains("로그인")
                ? android.view.View.VISIBLE : android.view.View.GONE);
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

        LinearLayout outer = new LinearLayout(this);
        outer.setPadding(ui.dp(12), 0, ui.dp(12), 0);
        LinearLayout card = ui.column(20, 18);
        card.setBackground(ui.rounded(ui.surface, 0, 20));
        outer.addView(card, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        title = ui.text("받는 중", 18, ui.ink, true);
        card.addView(title);

        status = ui.text("게시물을 찾고 있어요…", 15, ui.muted, false);
        card.addView(status, ui.matchWrap(6));

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setIndeterminate(true);
        card.addView(bar, ui.matchWrap(14));

        // 실패했을 때 가장 먼저 누를 버튼
        copy = ui.button("오류 복사", true);
        copy.setVisibility(android.view.View.GONE);
        copy.setOnClickListener(v -> LastError.copy(this));
        card.addView(copy, ui.matchWrap(14));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.END);
        openApp = ui.button("앱 열어 로그인", false);
        openApp.setPadding(ui.dp(16), 0, ui.dp(16), 0);
        openApp.setVisibility(android.view.View.GONE);
        openApp.setOnClickListener(v -> {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });
        Button close = ui.button("닫기", false);
        close.setPadding(ui.dp(20), 0, ui.dp(20), 0);
        close.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams gap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gap.rightMargin = ui.dp(8);
        row.addView(openApp, gap);
        row.addView(close);
        card.addView(row, ui.matchWrap(8));

        setContentView(outer);
    }
}
