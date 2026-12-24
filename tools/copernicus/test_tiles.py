"""Generate private, unmistakable test rasters in a temporary directory only."""

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import rasterio as rio
from PIL import Image

import tiles


def fixtures(folder):
    folder.mkdir()
    # Sparse TIFFs, only the test area is written. Never fetch real pixels here.
    item = {
        "id": tiles.PRODUCT, "collection": tiles.COLLECTION,
        "properties": {
            "product:type": "S2MSI_L3__MCQ", "proj:code": tiles.UTM,
            "start_datetime": "2026-07-01T00:00:00Z", "end_datetime": "2026-09-30T23:59:59Z",
            "published": None,
        },
        "bbox": [13.72, 44.24, 15.01, 45.16], "assets": {},
    }
    shape = [10008, 10008]
    transform = rio.Affine(10, 0, 399960, 0, -10, 5000040)
    xy = list(tiles.candidates(tiles.PULA, 13, 14))
    windows = [tiles.source_window(transform, shape, coord) for coord in xy]
    window = rio.windows.union(windows)
    h, w = int(window.height), int(window.width)
    row, col = np.ogrid[:h, :w]
    grid = ((col // 32 + row // 32) % 2).astype("int16")
    for band in tiles.BANDS:
        path = folder / f"{band}.tif"
        obs = band == "observations"
        dtype, nodata = ("uint16", 0) if obs else ("int16", -32768)
        with rio.open(path, "w", driver="GTiff", width=shape[1], height=shape[0],
                      crs=tiles.UTM, transform=transform, count=1, dtype=dtype,
                      nodata=nodata, tiled=True, sparse_ok=True, compress="DEFLATE") as ds:
            # Distinct magenta checks. Channel values are not real reflectance.
            values = {"B04": 3700, "B03": 100, "B02": 2300, "observations": 1}
            data = (values[band] + grid * (0 if obs else 300)).astype(dtype)
            ds.write(data, 1, window=window)
        url = f"{tiles.DOWNLOAD}/Nodes({tiles.PRODUCT})/Nodes({band}.tif)/$value"
        item["assets"][band] = {
            "alternate": {"https": {"href": url}}, "gsd": 10, "data_type": dtype,
            "proj:shape": shape, "proj:transform": list(transform)[:6],
            "file:size": path.stat().st_size, "nodata": nodata,
        }
    return item


class TileTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / tiles.PRODUCT
        self.out = Path(temp.name) / "synthetic-output"

    def test_xyz(self):
        item = tiles.check_item(fixtures(self.folder))
        meta, coords = tiles.plan(item, tiles.PULA, 13, 14)
        meta.update(synthetic=True, attribution="TEST ONLY")
        self.assertIn((13, 4411, 2951), coords)
        self.assertIn((14, 8822, 5902), coords)
        tiles.build(item, meta, coords, self.out, self.folder, None)
        data = json.loads((self.out / "manifest.json").read_text())
        self.assertEqual(len(data["tiles"]), 72)
        with Image.open(self.out / "14/8822/5902.jpg") as image:
            self.assertEqual((image.size, image.format), ((256, 256), "JPEG"))
            r, g, b = image.getpixel((128, 128))
            self.assertGreater(r, b)
            self.assertGreater(b, g)
        with self.assertRaises(ValueError):
            tiles.build(item, meta, coords, self.out, self.folder, None)

    def test_incomplete(self):
        item = fixtures(self.folder)
        meta, coords = tiles.plan(item, tiles.PULA, 0, 14)
        self.assertTrue(all(z >= 11 for z, _, _ in coords))
        xyz = (14, 8822, 5902)
        for band in ("observations", "B04"):
            with rio.open(self.folder / f"{band}.tif", "r+") as ds:
                area = tiles.source_window(ds.transform, ds.shape, xyz)
                data = ds.read(1, window=area)
                data[80, 80] = ds.nodata
                ds.write(data, 1, window=area)
            with tiles.ExitStack() as stack:
                sources = {b: stack.enter_context(rio.open(self.folder / f"{b}.tif"))
                           for b in tiles.BANDS}
                if band == "B04":
                    # Test the RGB mask independently from the zero observation count.
                    sources["observations"] = sources["B03"]
                self.assertFalse(tiles.render(sources, xyz, self.out / "missing.jpg"))
        self.assertFalse(self.out.exists())

    def test_access_and_validation(self):
        item = fixtures(self.folder)
        with patch.object(tiles.http, "open") as opener:
            with self.assertRaises(ValueError):
                tiles.download(item, self.folder, "")
            with self.assertRaises(ValueError) as error:
                tiles.download(item, self.folder, "synthetic-secret\n")
            self.assertNotIn("synthetic-secret", str(error.exception))
            opener.assert_not_called()
        item["assets"]["B02"]["alternate"]["https"]["href"] = "https://example.org/"
        with self.assertRaises(ValueError):
            tiles.check_item(item)
        with self.assertRaises(ValueError):
            tiles.plan(item, tiles.PULA, 0, 15)

    @unittest.skipUnless(os.environ.get("CHECK_STAC") == "1", "Set CHECK_STAC=1 for live STAC")
    def test_live_stac(self):
        meta, coords = tiles.plan(tiles.catalog(), tiles.PULA, 0, 14)
        self.assertIn((14, 8822, 5902), coords)
        self.assertEqual(meta["candidateCounts"][13], 16)
        self.assertEqual(meta["candidateCounts"][14], 56)
        self.assertGreater(meta["inputBytes"], 0)


if __name__ == "__main__":
    unittest.main()
