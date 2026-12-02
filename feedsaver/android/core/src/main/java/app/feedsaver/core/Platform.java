package app.feedsaver.core;

public enum Platform {
    INSTAGRAM("ig"), THREADS("th");

    public final String prefix;

    Platform(String prefix) { this.prefix = prefix; }
}
