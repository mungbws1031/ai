import json, os, tempfile, unittest
import storage
from routers import get_router, RouterError
from routers.demo import DemoRouter


class StorageRouterTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "state.json")

    def test_save_load_roundtrip(self):
        s = storage.load_state(self.path)
        self.assertEqual(s["router"], {"type": "demo"})
        s["children"].append({"name": "민준"})
        storage.save_state(self.path, s)
        self.assertEqual(storage.load_state(self.path)["children"][0]["name"], "민준")

    def test_save_is_atomic(self):
        storage.save_state(self.path, storage.load_state(self.path))
        self.assertEqual(os.listdir(self.dir), ["state.json"])
        with open(self.path, encoding="utf-8") as f:
            json.load(f)

    def test_demo_router_logs(self):
        r = get_router({"type": "demo"})
        self.assertIsInstance(r, DemoRouter)
        r.block("AA:AA:AA:AA:AA:01")
        self.assertEqual(r.log[-1], ("block", "AA:AA:AA:AA:AA:01"))

    def test_unknown_router_type_raises(self):
        with self.assertRaises(ValueError):
            get_router({"type": "nope"})

    def test_router_error_is_exception(self):
        self.assertTrue(issubclass(RouterError, Exception))


if __name__ == "__main__":
    unittest.main()
