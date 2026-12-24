"""Render Pula from the single Sentinel-2 L2A true-colour acquisition of 2026-08-14."""

import argparse
import json
import tempfile
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import rasterio as rio
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

from tiles import PULA, SIZE, UTM, WEB, candidates, source_window, tile_bounds

PRODUCT = "S2A_33TVK_20260814_1_L2A"
CATALOG = f"https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/{PRODUCT}"
TCI = ("https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
       f"33/T/VK/2026/8/{PRODUCT}/TCI.tif")


def catalog():
    with urlopen(CATALOG, timeout=30) as response:
        item = json.load(response)
    props, asset = item["properties"], item["assets"]["visual"]
    if (item["id"] != PRODUCT or item["collection"] != "sentinel-2-l2a"
            or not props["datetime"].startswith("2026-08-14T")
            or props["proj:epsg"] != 32633 or asset["href"] != TCI
            or asset["gsd"] != 10
            or [b["name"] for b in asset["eo:bands"]] != ["B04", "B03", "B02"]):
        raise ValueError("STAC zapis ne odgovara odabranom prizoru.")
    return item


def read_crop(item, xyzs):
    # Read the union once at native resolution. No per-tile downloads or lower-resolution overviews.
    asset = item["assets"]["visual"]
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="SERIAL",
                 GDAL_HTTP_TIMEOUT="60", GDAL_HTTP_MAX_RETRY="2", GDAL_HTTP_RETRY_DELAY="2"):
        with rio.open(TCI) as src:
            if (src.crs != UTM or src.dtypes != ("uint8",) * 3 or src.nodata != 0
                    or list(src.shape) != asset["proj:shape"]
                    or list(src.transform)[:6] != asset["proj:transform"]
                    or [b.name for b in src.colorinterp] != ["red", "green", "blue"]):
                raise ValueError("TCI ne odgovara opisu RGB kanala i mreže.")
            windows = [source_window(src.transform, src.shape, xyz) for xyz in xyzs]
            if None in windows:
                raise ValueError("Prizor ne pokriva sve tražene pločice.")
            crop = rio.windows.union(*windows)
            # Dataset mask combines all three bands. Red can be zero in a valid dark pixel.
            if not src.dataset_mask(window=crop).all():
                raise ValueError("U izrezu nedostaju podaci. Izvoz je zaustavljen.")
            return src.read(window=crop), src.window_transform(crop)


def build(output):
    if output.exists() or output.is_symlink():
        raise ValueError("Odaberi novu izlaznu mapu.")
    item = catalog()
    xyzs = list(candidates(PULA, 13, 14))
    rgb, transform = read_crop(item, xyzs)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp)
        names = []
        for xyz in xyzs:
            dest = np.empty((3, SIZE, SIZE), dtype=np.uint8)
            reproject(rgb, dest, src_transform=transform, src_crs=UTM, dst_crs=WEB,
                      dst_transform=from_bounds(*tile_bounds(*xyz), SIZE, SIZE),
                      dst_nodata=0, resampling=Resampling.bilinear)
            if not dest.any(axis=0).all():
                raise ValueError(f"Nepotpuna pločica {xyz}.")
            name = "%d/%d/%d.jpg" % xyz
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(np.moveaxis(dest, 0, -1)).save(
                path, "JPEG", quality=90, optimize=True, subsampling=0)
            names.append(name)
        manifest = {
            "product": PRODUCT, "year": 2026, "source": CATALOG,
            "attribution": "Contains modified Copernicus Sentinel data (2026)",
            "acquired": item["properties"]["datetime"], "sourceResolutionM": 10,
            "requestedBbox": list(PULA), "productBbox": item["bbox"],
            "crs": WEB, "tileSize": SIZE, "scheme": "xyz", "tiles": names,
            "jpegBytes": sum((stage / n).stat().st_size for n in names),
        }
        (stage / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        stage.rename(output)
    print(f"{PRODUCT} · {len(names)} pločice · {manifest['jpegBytes']} B · {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    try:
        build(parser.parse_args().output)
    except (OSError, KeyError, ValueError, TypeError, rio.errors.RasterioError) as exc:
        parser.exit(1, f"Priprema prizora nije uspjela. {exc}\n")
