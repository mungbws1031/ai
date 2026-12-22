import { test } from "node:test";
import assert from "node:assert/strict";
import { linkKind, videoIdFrom, fetchVideoText } from "../src/youtube.js";

const ID = "abcdefghijk";

test("linkKind: 유튜브·다른 SNS·그 밖", () => {
  assert.equal(linkKind(`https://youtube.com/shorts/${ID}`), "youtube");
  assert.equal(linkKind(`https://youtu.be/${ID}`), "youtube");
  assert.equal(linkKind("https://www.instagram.com/reel/x"), "other_sns");
  assert.equal(linkKind("https://vm.tiktok.com/x"), "other_sns");
  assert.equal(linkKind("https://www.tiktok.com/@a/video/1"), "other_sns");
  assert.equal(linkKind("hello"), "bad");
  assert.equal(linkKind("https://example.com"), "bad");
});

test("videoIdFrom: 여러 꼴의 링크", () => {
  for (const u of [
    `https://youtube.com/shorts/${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=3`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `  https://youtu.be/${ID}?si=zz  `,
    `https://youtube.com/shorts/${ID}?feature=share`,
  ]) assert.equal(videoIdFrom(u), ID, u);
  assert.equal(videoIdFrom("https://youtube.com/watch?v=short"), null);
  assert.equal(videoIdFrom("https://example.com/shorts/abcdefghijk"), null);
});

function fakeFetch({ videos = 200, comments = 200, items, desc = "계란 6개, 간장 5큰술" } = {}) {
  const urls = [];
  const fn = async (url) => {
    urls.push(String(url));
    const isVideos = String(url).includes("/videos?");
    const status = isVideos ? videos : comments;
    const body = isVideos
      ? { items: items ?? [{ snippet: { title: "마약계란", channelTitle: "요리곰", description: desc } }] }
      : { items: [{ snippet: { topLevelComment: { snippet: { textOriginal: "댓글 하나 소금 약간" } } } },
                  { snippet: { topLevelComment: { snippet: { textOriginal: "댓글 둘 설탕 1큰술" } } } }] };
    return new Response(JSON.stringify(status === 200 ? body : { error: {} }), { status });
  };
  return { fn, urls };
}

test("fetchVideoText: 제목·채널·설명·댓글을 모은다", async () => {
  const f = fakeFetch();
  const r = await fetchVideoText(ID, "K", f.fn);
  assert.equal(r.title, "마약계란");
  assert.equal(r.channel, "요리곰");
  assert.match(r.text, /간장 5큰술/);
  assert.match(r.text, /댓글 하나/);
  assert.match(r.text, /댓글 둘/);
  assert.equal(f.urls.length, 2);
  for (const u of f.urls) assert.match(u, /[?&]key=K(&|$)/);
});

test("fetchVideoText: 영상 없음", async () => {
  await assert.rejects(fetchVideoText(ID, "K", fakeFetch({ items: [] }).fn), (e) => e.code === "video_not_found");
});

test("fetchVideoText: 댓글이 꺼져 있어도 된다", async () => {
  const r = await fetchVideoText(ID, "K", fakeFetch({ comments: 403 }).fn);
  assert.match(r.text, /간장/);
  assert.doesNotMatch(r.text, /댓글 하나/);
});

test("fetchVideoText: 유튜브 오류는 upstream", async () => {
  await assert.rejects(fetchVideoText(ID, "K", fakeFetch({ videos: 500 }).fn), (e) => e.code === "upstream");
  await assert.rejects(fetchVideoText(ID, "K", async () => { throw new TypeError("net"); }), (e) => e.code === "upstream");
});

test("fetchVideoText: 긴 글은 12000자에서 자른다", async () => {
  const r = await fetchVideoText(ID, "K", fakeFetch({ desc: "가".repeat(20000) }).fn);
  assert.ok(r.text.length <= 12000);
});

import { fetchChannelVideos, handleFrom } from "../src/youtube.js";

test("handleFrom: 핸들·주소에서 @핸들만 뽑는다", () => {
  assert.equal(handleFrom("@paik_jongwon"), "@paik_jongwon");
  assert.equal(handleFrom("paik_jongwon"), "@paik_jongwon");
  assert.equal(handleFrom("@만개의레시피"), "@만개의레시피");
  assert.equal(handleFrom("https://www.youtube.com/@1mincook/shorts"), "@1mincook");
  assert.equal(handleFrom("https://m.youtube.com/@onemealaday888"), "@onemealaday888");
  assert.equal(handleFrom(""), null);
  assert.equal(handleFrom("@a b"), null);
  assert.equal(handleFrom("https://example.com/@x"), null);
  assert.equal(handleFrom("https://www.youtube.com/watch?v=abcdefghijk"), null);
  assert.equal(handleFrom("@" + "a".repeat(80)), null);
});

function chFetch({ channels = 200, items = 200, chItems, plItems } = {}) {
  const urls = [];
  const fn = async (url) => {
    const u = String(url); urls.push(u);
    const isCh = u.includes("/channels?");
    const status = isCh ? channels : items;
    const body = isCh
      ? { items: chItems ?? [{ snippet: { title: "요리곰" }, contentDetails: { relatedPlaylists: { uploads: "UUabc" } } }] }
      : { items: plItems ?? [
          { snippet: { title: "마약계란", publishedAt: "2026-12-01T00:00:00Z", resourceId: { videoId: "abcdefghijk" }, thumbnails: { medium: { url: "https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg" } } } },
          { snippet: { title: "Private video", resourceId: { videoId: "privatevid1" } } },
          { snippet: { title: "Deleted video", resourceId: { videoId: "deletedvid1" } } },
          { snippet: { title: "나쁜 아이디", resourceId: { videoId: "x" } } },
          { snippet: { title: "두부조림", publishedAt: "2026-11-30T00:00:00Z", resourceId: { videoId: "bcdefghijkl" }, thumbnails: {} } },
        ] };
    return new Response(JSON.stringify(status === 200 ? body : { error: {} }), { status });
  };
  return { fn, urls };
}

test("fetchChannelVideos: 채널 이름과 최근 영상(공개·정상 아이디만)", async () => {
  const f = chFetch();
  const r = await fetchChannelVideos("@요리곰", "K", f.fn);
  assert.equal(r.title, "요리곰");
  assert.equal(r.handle, "@요리곰");
  assert.deepEqual(r.videos.map((v) => v.id), ["abcdefghijk", "bcdefghijkl"]);
  assert.equal(r.videos[0].title, "마약계란");
  assert.match(r.videos[0].thumb, /^https:\/\/i\.ytimg\.com\//);
  assert.equal(r.videos[1].thumb, "");
  assert.equal(f.urls.length, 2);
  assert.match(f.urls[0], /forHandle=%40%EC%9A%94%EB%A6%AC%EA%B3%B0/);
  assert.match(f.urls[1], /playlistId=UUabc/);
  for (const u of f.urls) assert.match(u, /[?&]key=K(&|$)/);
});

test("fetchChannelVideos: 채널 없음·유튜브 오류", async () => {
  await assert.rejects(fetchChannelVideos("@x", "K", chFetch({ chItems: [] }).fn), (e) => e.code === "channel_not_found");
  await assert.rejects(fetchChannelVideos("@x", "K", chFetch({ channels: 500 }).fn), (e) => e.code === "upstream");
  await assert.rejects(fetchChannelVideos("@x", "K", chFetch({ items: 500 }).fn), (e) => e.code === "upstream");
});
