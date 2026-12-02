package app.feedsaver.core;

/** 공유된 게시물 하나: 플랫폼, 링크에 있던 계정 이름("_"=모름), 게시물 코드. */
public record Post(Platform platform, String user, String code) {}
