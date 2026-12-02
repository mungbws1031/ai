package app.feedsaver.core;

import java.math.BigInteger;

/** 인스타 게시물 코드(shortcode) → 미디어 ID. gallery-dl 의 id_from_shortcode 와 같은 계산. */
public final class Shortcode {
    private static final String ALPHABET =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    private static final BigInteger BASE = BigInteger.valueOf(64);

    private Shortcode() {}

    public static BigInteger toMediaId(String code) {
        if (code.length() > 28) code = code.substring(0, code.length() - 28); // 비공개 계정용 긴 코드
        BigInteger n = BigInteger.ZERO;
        for (char c : code.toCharArray()) {
            n = n.multiply(BASE).add(BigInteger.valueOf(ALPHABET.indexOf(c)));
        }
        return n;
    }
}
