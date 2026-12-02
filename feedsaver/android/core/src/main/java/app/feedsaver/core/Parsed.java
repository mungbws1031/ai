package app.feedsaver.core;

import java.util.List;

/** 게시물에서 찾은 사진·영상 원본 주소와 캡션, 작성자(모르면 null). */
public record Parsed(List<Media> media, String caption, String user) {}
