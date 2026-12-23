package app.feedsaver;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import app.feedsaver.core.Errors;
import app.feedsaver.core.Links;
import app.feedsaver.core.Platform;

/** 첫 화면: 사용법, 로그인 상태, 링크 붙여넣어 받기. */
public class MainActivity extends Activity {
    private Ui ui;
    private TextView igStatus, thStatus;
    private Button igButton, thButton;
    private EditText link;
    private Button copyError;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ui = new Ui(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setFitsSystemWindows(true);
        LinearLayout col = ui.column(20, 24);
        scroll.addView(col);

        // 제목
        col.addView(ui.text("피드세이버", 28, ui.ink, true));
        col.addView(ui.text("인스타그램·스레드의 사진과 영상을 원본 그대로 갤러리에 저장해요.", 15, ui.muted, false),
                ui.matchWrap(6));

        // 1) 사용법 — 가장 자주 볼 내용이라 맨 위
        LinearLayout how = ui.card();
        how.addView(ui.text("저장하는 법", 16, ui.ink, true));
        how.addView(ui.text(
                "1. 인스타·스레드 앱에서 게시물의 공유 버튼\n"
                        + "2. 앱 목록에서 ‘피드세이버로 저장’ 선택\n"
                        + "    (안 보이면 ‘더보기’ 또는 링크 복사 → 아래에 붙여넣기)\n"
                        + "3. 갤러리 › FeedSaver 앨범에서 확인",
                15, ui.ink, false), ui.matchWrap(8));
        col.addView(how, ui.matchWrap(24));

        // 2) 로그인
        LinearLayout login = ui.card();
        login.addView(ui.text("로그인 (선택)", 16, ui.ink, true));
        login.addView(ui.text("로그인 없이도 공개 게시물은 받아져요. 인스타는 로그인하면 원본 화질로, 비공개 계정 글도 받을 수 있어요. "
                + "로그인 정보는 이 폰의 앱 안에만 저장돼요.", 13, ui.muted, false), ui.matchWrap(4));
        igStatus = ui.text("", 14, ui.muted, false);
        igButton = ui.button("", false);
        login.addView(row("인스타그램", igStatus, igButton), ui.matchWrap(14));
        thStatus = ui.text("", 14, ui.muted, false);
        thButton = ui.button("", false);
        login.addView(row("스레드", thStatus, thButton), ui.matchWrap(10));
        igButton.setOnClickListener(v -> openLogin(Platform.INSTAGRAM));
        thButton.setOnClickListener(v -> openLogin(Platform.THREADS));
        col.addView(login, ui.matchWrap(12));

        // 3) 링크로 받기
        LinearLayout byLink = ui.card();
        byLink.addView(ui.text("링크로 받기", 16, ui.ink, true));
        link = new EditText(this);
        link.setHint("게시물 링크 붙여넣기");
        link.setTextSize(15);
        link.setSingleLine(true);
        link.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        link.setTextColor(ui.ink);
        link.setHintTextColor(ui.muted);
        link.setBackground(ui.rounded(ui.bg, ui.line, 10));
        link.setPadding(ui.dp(12), ui.dp(12), ui.dp(12), ui.dp(12));
        byLink.addView(link, ui.matchWrap(10));
        LinearLayout buttons = new LinearLayout(this);
        Button paste = ui.button("붙여넣기", false);
        Button save = ui.button("저장", true);
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        LinearLayout.LayoutParams half2 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        half2.leftMargin = ui.dp(8);
        buttons.addView(paste, half);
        buttons.addView(save, half2);
        byLink.addView(buttons, ui.matchWrap(10));
        paste.setOnClickListener(v -> pasteClipboard());
        save.setOnClickListener(v -> saveLink());
        col.addView(byLink, ui.matchWrap(12));

        copyError = ui.button("마지막 오류 복사", false);
        copyError.setOnClickListener(v -> LastError.copy(this));
        col.addView(copyError, ui.matchWrap(12));

        // 아래: 로그아웃, 안내, 버전
        TextView logout = ui.text("모든 계정에서 로그아웃", 14, ui.accent, false);
        logout.setPadding(0, ui.dp(12), 0, ui.dp(12));
        logout.setOnClickListener(v -> confirmLogout());
        col.addView(logout, ui.matchWrap(16));
        col.addView(ui.text("개인 보관용이에요. 다른 사람의 게시물을 다시 올리거나 상업적으로 쓰지 마세요.",
                12, ui.muted, false), ui.matchWrap(4));
        col.addView(ui.text("버전 " + LastError.version(this), 12, ui.muted, false), ui.matchWrap(4));

        scroll.setBackgroundColor(ui.bg);
        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshLogin();
        copyError.setVisibility(LastError.exists(this) ? android.view.View.VISIBLE : android.view.View.GONE);
    }

    private LinearLayout row(String name, TextView status, Button button) {
        LinearLayout r = new LinearLayout(this);
        r.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.addView(ui.text(name, 15, ui.ink, true));
        texts.addView(status);
        r.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        button.setPadding(ui.dp(16), 0, ui.dp(16), 0);
        r.addView(button);
        return r;
    }

    private void refreshLogin() {
        show(Platform.INSTAGRAM, igStatus, igButton);
        show(Platform.THREADS, thStatus, thButton);
    }

    private void show(Platform p, TextView status, Button button) {
        boolean in = Session.loggedIn(p);
        status.setText(in ? "● 로그인됨" : "○ 로그인 안 됨");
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
        if (Links.parse(text) == null && Links.shareUrl(text) == null) {
            Toast.makeText(this, Errors.UNSUPPORTED, Toast.LENGTH_LONG).show();
            return;
        }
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
