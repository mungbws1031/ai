from feedsaver.core import plan_sends

MB = 1024 * 1024


def make(tmp_path, name, size=10):
    f = tmp_path / name
    with f.open("wb") as fh:
        fh.truncate(size)
    return f


def test_album_mode_sends_photos_and_videos_as_one_album(tmp_path):
    files = [make(tmp_path, "a_01.jpg"), make(tmp_path, "a_02.mp4")]
    groups, skipped = plan_sends(files, mode="album")
    assert groups == [[("photo", files[0]), ("video", files[1])]]
    assert skipped == []


def test_album_splits_every_10_items(tmp_path):
    files = [make(tmp_path, f"p_{i:02d}.jpg") for i in range(12)]
    groups, _ = plan_sends(files, mode="album")
    assert [len(g) for g in groups] == [10, 2]


def test_file_mode_sends_originals_as_documents(tmp_path):
    files = [make(tmp_path, "a_01.jpg"), make(tmp_path, "a_02.mp4")]
    groups, _ = plan_sends(files, mode="file")
    assert groups == [[("document", files[0]), ("document", files[1])]]


def test_photo_over_10mb_goes_as_document_in_album_mode(tmp_path):
    small = make(tmp_path, "s.jpg")
    big = make(tmp_path, "b.png", 11 * MB)
    groups, _ = plan_sends([small, big], mode="album")
    assert groups == [[("photo", small)], [("document", big)]]


def test_files_over_50mb_are_skipped(tmp_path):
    ok = make(tmp_path, "v1.mp4", 5 * MB)
    huge = make(tmp_path, "v2.mp4", 51 * MB)
    groups, skipped = plan_sends([ok, huge], mode="album")
    assert groups == [[("video", ok)]]
    assert skipped == [huge]


def test_none_mode_sends_nothing(tmp_path):
    files = [make(tmp_path, "a.jpg")]
    assert plan_sends(files, mode="none") == ([], [])
