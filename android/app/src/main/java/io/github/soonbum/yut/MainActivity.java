package io.github.soonbum.yut;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

/** 앱 안에 넣어 둔 웹 게임을 전체 화면으로 보여 준다. 인터넷은 쓰지 않는다. */
public class MainActivity extends Activity {
    // 설정과 진행 중인 게임이 이 주소의 local storage에 저장된다. 바꾸면 저장된 게임이 사라진다.
    private static final String START_URL = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/index.html";

    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.background));
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }
        });
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // 브라우저에서와 같은 크기로 보여 준다. 시스템 글자 크기를 따르면 게임 화면 배치가 깨진다.
        settings.setTextZoom(100);

        FrameLayout root = new FrameLayout(this);
        root.addView(webView);
        setContentView(root);
        fillScreen(root);

        webView.loadUrl(START_URL);
    }

    /** 상태 표시줄과 내비게이션 바를 숨기고, 카메라 구멍과 키보드 자리만 비운다. */
    private void fillScreen(FrameLayout root) {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(params);
        }
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets space = insets.getInsets(WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(space.left, space.top, space.right, space.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        hideSystemBars();
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // 다른 앱이나 대화 상자에 다녀오면 시스템 바가 다시 나와 있을 수 있다.
        if (hasFocus) hideSystemBars();
    }

    /** 뒤로 가기를 눌러도 게임을 닫지 않고 홈 화면으로만 나가, 돌아오면 하던 화면이 바로 보인다. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        moveTaskToBack(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }
}
