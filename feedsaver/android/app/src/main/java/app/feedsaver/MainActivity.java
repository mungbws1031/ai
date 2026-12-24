package app.feedsaver;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import app.feedsaver.core.Platform;
import java.util.List;

/** 첫 화면: 링크 붙여넣어 받기, 사용법, 로그인 상태. */
public class MainActivity extends Activity {
    private Ui ui;
    private TextView igStatus, thStatus;
    private Button igButton, thButton;
    private EditText link;
    private Button copyError, logout;
    private Prints prints;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ui = new Ui(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setFitsSystemWindows(true);
        scroll.setBackgroundColor(ui.bg);
        LinearLayout col = ui.column(0, 0);
        scroll.addView(col);
        col.setFocusableInTouchMode(true);   // 켜자마자 입력칸에 커서가 서지 않게

        LinearLayout head = ui.column(24, 0);
        head.addView(ui.title("피드세이버", 32, ui.ink), ui.matchWrap(20));
        head.addView(ui.text("인스타와 스레드의 사진, 영상을 갤러리에 저장해요.", 15, ui.muted, false), ui.matchWrap(4));
        col.addView(head);
        col.addView(pocket(), ui.matchWrap(12));

        copyError = ui.secondary("마지막 오류 복사", ui.ink, ui.line);
        copyError.setOnClickListener(v -> LastError.copy(this));
        LinearLayout.LayoutParams wide = ui.matchWrap(16);
        wide.leftMargin = wide.rightMargin = ui.dp(24);
        col.addView(copyError, wide);

        LinearLayout body = ui.column(24, 0);
        body.addView(ui.title("앱에서 바로 저장하기", 20, ui.ink), ui.matchWrap(32));
        body.addView(step("1", "게시물에서 공유 버튼을 눌러요", null), ui.matchWrap(14));
        body.addView(step("2", "‘피드세이버로 저장’을 골라요", "안 보이면 링크를 복사해 위에 붙여넣어 주세요."), ui.matchWrap(12));
        body.addView(step("3", "갤러리의 FeedSaver 앨범에서 봐요", null), ui.matchWrap(12));

        body.addView(ui.title("로그인", 20, ui.ink), ui.matchWrap(36));
        body.addView(ui.text("공개 게시물은 로그인 없이도 저장을 시도해요. 로그인해야 보이는 글은 로그인한 뒤 저장할 수 있어요. "
                + "로그인 정보는 이 폰의 앱 안에만 남아요.", 14, ui.muted, false), ui.matchWrap(6));
        igStatus = ui.text("", 14, ui.muted, false);
        igButton = ui.secondary("", ui.ink, ui.line);
        body.addView(row("인스타그램", igStatus, igButton), ui.matchWrap(16));
        thStatus = ui.text("", 14, ui.muted, false);
        thButton = ui.secondary("", ui.ink, ui.line);
        body.addView(row("스레드", thStatus, thButton), ui.matchWrap(12));
        igButton.setOnClickListener(v -> openLogin(Platform.INSTAGRAM));
        thButton.setOnClickListener(v -> openLogin(Platform.THREADS));

        logout = ui.plain("모든 계정에서 로그아웃", ui.muted);
        logout.setPadding(0, 0, 0, 0);
        logout.setOnClickListener(v -> confirmLogout());
        LinearLayout.LayoutParams left = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        left.topMargin = ui.dp(8);
        body.addView(logout, left);

        body.addView(ui.text("개인 보관용이에요. 다른 사람의 게시물을 다시 올리거나 상업적으로 쓰지 마세요.\n버전 "
                + LastError.version(this), 13, ui.muted, false), ui.matchWrap(28));
        body.setPadding(ui.dp(24), 0, ui.dp(24), ui.dp(28));
        col.addView(body);
        setContentView(scroll);
    }

    /** 첫 화면의 주인공: 최근 저장한 사진이 고개를 내민 봉투. 봉투 앞면에 링크를 넣는다. */
    private FrameLayout pocket() {
        FrameLayout f = new FrameLayout(this);
        prints = new Prints(this, ui, 118);
        f.addView(prints, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(190)));

        LinearLayout front = ui.column(24, 24);
        front.setPadding(ui.dp(24), ui.dp(46), ui.dp(24), ui.dp(24));
        front.setBackground(new Pocket(ui.pocket, ui.dp(30), 0, 0));
        front.setClickable(true);   // 봉투에 가려진 사진이 눌리지 않게

        LinearLayout field = new LinearLayout(this);
        field.setGravity(Gravity.CENTER_VERTICAL);
        field.setBackground(ui.rounded(0xFFFFFFFF, 0, 14));
        link = new EditText(this);
        link.setHint("게시물 링크");
        link.setTextSize(16);
        link.setSingleLine(true);
        link.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        link.setTextColor(Ui.NAVY);
        link.setHintTextColor(0xFF6A7289);
        link.setBackground(null);
        link.setTextCursorDrawable(cursor());
        link.setPadding(ui.dp(16), 0, ui.dp(4), 0);
        field.addView(link, new LinearLayout.LayoutParams(0, ui.dp(54), 1));
        Button paste = ui.plain("붙여넣기", 0xFF2B4BB8);
        paste.setOnClickListener(v -> pasteClipboard());
        field.addView(paste);
        front.addView(field, ui.matchWrap(0));

        Button save = ui.primary("저장");
        save.setOnClickListener(v -> saveLink());
        front.addView(save, ui.matchWrap(10));

        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = ui.dp(122);
        f.addView(front, p);
        return f;
    }

    private GradientDrawable cursor() {
        GradientDrawable d = ui.rounded(Ui.NAVY, 0, 1);
        d.setSize(ui.dp(2), 0);
        return d;
    }

    private LinearLayout step(String number, String text, String hint) {
        LinearLayout r = new LinearLayout(this);
        TextView n = ui.title(number, 16, Ui.NAVY);
        n.setGravity(Gravity.CENTER);
        n.setBackground(ui.rounded(ui.pocket, 0, 15));
        r.addView(n, new LinearLayout.LayoutParams(ui.dp(30), ui.dp(30)));
        LinearLayout texts = ui.column(0, 0);
        texts.setPadding(ui.dp(14), ui.dp(3), 0, 0);
        texts.addView(ui.text(text, 16, ui.ink, false));
        if (hint != null) texts.addView(ui.text(hint, 14, ui.muted, false), ui.matchWrap(2));
        r.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        return r;
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshLogin();
        new Thread(() -> {
            List<Album.Item> items = Album.recent(this, 3);
            runOnUiThread(() -> {
                if (!isDestroyed()) prints.show(items);
            });
        }, "feedsaver-album").start();
        copyError.setVisibility(LastError.exists(this) ? android.view.View.VISIBLE : android.view.View.GONE);
    }

    private LinearLayout row(String name, TextView status, Button button) {
        LinearLayout r = new LinearLayout(this);
        r.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.addView(ui.text(name, 16, ui.ink, true));
        texts.addView(status);
        r.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        r.addView(button);
        return r;
    }

    private void refreshLogin() {
        show(Platform.INSTAGRAM, igStatus, igButton);
        show(Platform.THREADS, thStatus, thButton);
        logout.setVisibility(Session.loggedIn(Platform.INSTAGRAM) || Session.loggedIn(Platform.THREADS)
                ? android.view.View.VISIBLE : android.view.View.GONE);
    }

    private void show(Platform p, TextView status, Button button) {
        boolean in = Session.loggedIn(p);
        status.setText(in ? "로그인됨" : "로그인 안 함");
        status.setTextColor(in ? ui.ok : ui.muted);
        button.setText(in ? "다시 로그인" : "로그인");
    }

    private void openLogin(Platform p) {
        startActivity(new Intent(this, LoginActivity.class).putExtra(LoginActivity.EXTRA_PLATFORM, p.name()));
    }

    private void pasteClipboard() {
        ClipboardManager cm = getSystemService(ClipboardManager.class);
        ClipData clip = cm == null ? null : cm.getPrimaryClip();
        if (clip != null && clip.getItemCount() > 0) {
            CharSequence t = clip.getItemAt(0).coerceToText(this);
            if (t != null) link.setText(t);
        }
    }

    private void saveLink() {
        String text = link.getText().toString();
        if (text.trim().isEmpty()) {
            Toast.makeText(this, "게시물 링크를 붙여넣어 주세요.", Toast.LENGTH_SHORT).show();
            return;
        }
        // 지원하지 않는 링크도 저장 창에서 알려야 [오류 복사]를 쓸 수 있다.
        startActivity(new Intent(this, ShareActivity.class).putExtra(Intent.EXTRA_TEXT, text));
        link.setText("");
    }

    private void confirmLogout() {
        new AlertDialog.Builder(this)
                .setMessage("인스타그램과 스레드에서 모두 로그아웃할까요?")
                .setPositiveButton("로그아웃", (d, w) -> {
                    Session.logoutAll();
                    refreshLogin();
                })
                .setNegativeButton("취소", null)
                .show();
    }
}
