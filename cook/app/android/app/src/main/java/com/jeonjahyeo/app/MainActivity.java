package com.jeonjahyeo.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareInPlugin.class);
        // 시스템이 화면을 되살릴 때는 예전 공유가 그대로 다시 온다. 이미 처리했으니 보통 실행으로 바꾼다.
        if (savedInstanceState != null && ShareInPlugin.isShare(getIntent())) {
            setIntent(new Intent(this, MainActivity.class));
        }
        super.onCreate(savedInstanceState);
    }
}
