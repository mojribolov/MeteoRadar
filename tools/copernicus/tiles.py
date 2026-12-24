"""Small single-product Sentinel-2 L3 pilot for Pula. No uploads or local secrets."""

import argparse
import json
import math
import os
import tempfile
from contextlib import ExitStack
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

import numpy as np
import rasterio as rio
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds
from rasterio.windows import Window

PRODUCT = "Sentinel-2_mosaic_2026_Q3_33TVK_0_0"
COLLECTION = "sentinel-2-global-mosaics"
CATALOG = f"https://stac.dataspace.copernicus.eu/v1/collections/{COLLECTION}/items/{PRODUCT}"
DOWNLOAD = ("https://download.dataspace.copernicus.eu/odata/v1/"
            "Products(cb4dbd05-e465-4cf4-929e-abb474594f26)")
PULA = (13.79, 44.82, 13.93, 44.92)
RGB = ("B04", "B03", "B02")
BANDS = (*RGB, "observations")
WEB = "EPSG:3857"
UTM = "EPSG:32633"
EXTENT = math.pi * 6378137
SIZE = 256


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None  # Do not forward the bearer token, even on a redirect.


http = build_opener(NoRedirect())


def check_item(item):
    p = item["properties"]
    if (item["id"] != PRODUCT or item["collection"] != COLLECTION
            or p["product:type"] != "S2MSI_L3__MCQ" or p["proj:code"] != UTM
            or p["start_datetime"] != "2026-07-01T00:00:00Z"
            or p["end_datetime"] != "2026-09-30T23:59:59Z"):
        raise ValueError("Neočekivan proizvod, razdoblje ili projekcija.")
    for name in BANDS:
        a = item["assets"][name]
        url = f"{DOWNLOAD}/Nodes({PRODUCT})/Nodes({name}.tif)/$value"
        if (a["alternate"]["https"]["href"] != url or a["gsd"] != 10
                or a["proj:shape"] != [10008, 10008]
                or a["proj:transform"] != [10, 0, 399960, 0, -10, 5000040]
                or a["nodata"] != (0 if name == "observations" else -32768)
                or not 0 < a["file:size"] < 300_000_000):
            raise ValueError(f"Neočekivani metapodaci za {name}.")
    return item


def catalog():
    with http.open(CATALOG, timeout=60) as response:
        return check_item(json.loads(response.read(1_000_000)))


def download(item, folder, token):
    if not token:
        raise ValueError("Potreban je lokalni CDSE_TOKEN ili --input.")
    if not token.isascii() or not token.isprintable() or " " in token:
        raise ValueError("Neispravan format pristupnog tokena.")
    for name in BANDS:
        url = f"{DOWNLOAD}/Nodes({PRODUCT})/Nodes({name}.tif)/$value"
        request = Request(url, headers={"Authorization": f"Bearer {token}"})
        left = item["assets"][name]["file:size"]
        with http.open(request, timeout=120) as response, (folder / f"{name}.tif").open("xb") as out:
            while data := response.read(1024 * 1024):
                left -= len(data)
                if left < 0:
                    raise ValueError(f"Prevelika datoteka za {name}.")
                out.write(data)
        if left:
            raise ValueError(f"Nepotpun prijenos za {name}.")


def open_bands(stack, folder, item):
    if folder.name != PRODUCT:
        raise ValueError("Naziv ulazne mape mora biti jednak ID-u proizvoda.")
    sources = {}
    for name in BANDS:
        path = folder / f"{name}.tif"
        asset = item["assets"][name]
        if path.stat().st_size != asset["file:size"]:
            raise ValueError(f"Veličina {name} ne odgovara katalogu.")
        ds = stack.enter_context(rio.open(path))
        if (ds.driver != "GTiff" or ds.count != 1 or ds.crs != UTM
                or ds.dtypes[0] != asset["data_type"] or ds.nodata != asset["nodata"]
                or list(ds.shape) != asset["proj:shape"]
                or list(ds.transform)[:6] != asset["proj:transform"]):
            raise ValueError(f"Nepodudarna mreža za {name}.")
        sources[name] = ds
    return sources


def tile_bounds(z, x, y):
    side = 2 * EXTENT / (1 << z)
    return (x * side - EXTENT, EXTENT - (y + 1) * side,
            (x + 1) * side - EXTENT, EXTENT - y * side)


def candidates(bbox, zmin, zmax):
    west, south, east, north = bbox
    if not (13.72 <= west < east <= 15.01 and 44.24 <= south < north <= 45.16
            and 0 <= zmin <= zmax <= 14):
        raise ValueError("Odaberi područje unutar 33TVK i razine između 0 i 14.")
    left, bottom, right, top = transform_bounds("EPSG:4326", WEB, *bbox)
    for z in range(zmin, zmax + 1):
        side = 2 * EXTENT / (1 << z)
        for x in range(math.floor((left + EXTENT) / side), math.ceil((right + EXTENT) / side)):
            for y in range(math.floor((EXTENT - top) / side), math.ceil((EXTENT - bottom) / side)):
                yield z, x, y


def source_window(transform, shape, xyz):
    # Reject the entire tile if its densified footprint + interpolation margin
    # falls outside this granule. Never manufacture a border at an adjacent scene.
    bounds = tile_bounds(*xyz)
    if bounds[2] - bounds[0] > 200_000:
        return None  # Wider than the projected 100 km scene, including the world tile.
    box = transform_bounds(WEB, UTM, *bounds, densify_pts=32)
    raw = rio.windows.from_bounds(*box, transform=transform)
    x, y = math.floor(raw.col_off) - 1, math.floor(raw.row_off) - 1
    end_x = math.ceil(raw.col_off + raw.width) + 1
    end_y = math.ceil(raw.row_off + raw.height) + 1
    if x < 0 or y < 0 or end_x > shape[1] or end_y > shape[0]:
        return None
    return Window(x, y, end_x - x, end_y - y)


def render(sources, xyz, path):
    ds = sources["observations"]
    window = source_window(ds.transform, ds.shape, xyz)
    if window is None:
        return False
    # Validate the full resolution window, not a resampled mask that can bridge holes.
    for band in sources.values():
        for row in range(0, window.height, 256):
            section = Window(window.col_off, window.row_off + row,
                             window.width, min(256, window.height - row))
            if not band.read_masks(1, window=section).all():
                return False
    image = np.empty((SIZE, SIZE, 3), dtype=np.uint8)
    dst = from_bounds(*tile_bounds(*xyz), SIZE, SIZE)
    for channel, name in enumerate(RGB):
        values = np.empty((SIZE, SIZE), dtype=np.float32)
        reproject(rio.band(sources[name], 1), values, dst_transform=dst, dst_crs=WEB,
                  dst_nodata=np.nan, resampling=Resampling.bilinear)
        if not np.isfinite(values).all():
            return False
        # Same fixed RGB gain as the official CDSE example, identical on neighbouring tiles.
        image[:, :, channel] = np.clip(np.rint(values * (255 * 2.5 / 10000)), 0, 255)
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(image).save(path, "JPEG", quality=90, optimize=True, subsampling=0)
    return True


def plan(item, bbox, zmin, zmax):
    asset = item["assets"]["B04"]
    transform = rio.Affine(*asset["proj:transform"])
    tiles = [xyz for xyz in candidates(bbox, zmin, zmax)
             if source_window(transform, asset["proj:shape"], xyz) is not None]
    meta = {
        "product": PRODUCT, "year": 2026, "source": CATALOG,
        "attribution": "Contains modified Copernicus Sentinel data (2026)",
        "start": item["properties"]["start_datetime"], "end": item["properties"]["end_datetime"],
        "published": item["properties"]["published"], "sourceResolutionM": 10,
        "requestedBbox": list(bbox), "productBbox": item["bbox"],
        "crs": WEB, "scheme": "xyz", "tileSize": SIZE,
        "inputBytes": sum(item["assets"][b]["file:size"] for b in BANDS),
        "candidateCounts": {z: sum(t[0] == z for t in tiles) for z in range(zmin, zmax + 1)},
    }
    return meta, tiles


def build(item, meta, tiles, output, folder, token):
    if output.exists() or output.is_symlink():
        raise ValueError("Izlazna mapa mora biti nova.")
    if not tiles:
        raise ValueError("Nijedna cijela pločica ne stane u ovaj proizvod.")
    with ExitStack() as stack:
        if folder is None:
            folder = Path(stack.enter_context(tempfile.TemporaryDirectory())) / PRODUCT
            folder.mkdir()
            download(item, folder, token)
        sources = open_bands(stack, folder, item)
        output.parent.mkdir(parents=True, exist_ok=True)
        stage = Path(stack.enter_context(tempfile.TemporaryDirectory(dir=output.parent)))
        names = []
        for xyz in tiles:
            name = "%d/%d/%d.jpg" % xyz
            if render(sources, xyz, stage / name):
                names.append(name)
        if not names:
            raise ValueError("Nema cijelih pločica s valjanim opažanjima.")
        meta["tiles"] = names
        meta["jpegBytes"] = sum((stage / n).stat().st_size for n in names)
        (stage / "manifest.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
        stage.rename(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["plan", "build"])
    parser.add_argument("--bbox", nargs=4, type=float, default=PULA, metavar=("W", "S", "E", "N"))
    parser.add_argument("--min-zoom", type=int, default=0)
    parser.add_argument("--max-zoom", type=int, default=14)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.command == "build" and not args.output:
        parser.error("Za izradu treba --output.")
    try:
        item = catalog()
        meta, tiles = plan(item, args.bbox, args.min_zoom, args.max_zoom)
        if args.command == "build":
            build(item, meta, tiles, args.output, args.input, os.environ.get("CDSE_TOKEN"))
        print(json.dumps({k: v for k, v in meta.items() if k != "tiles"}, indent=2))
        if "tiles" in meta:
            print(f"Spremljeno {len(meta['tiles'])} od {len(tiles)} mogućih pločica.")
    except HTTPError as exc:
        parser.exit(1, f"CDSE je odgovorio s HTTP {exc.code}. Provjeri pristup.\n")
    except (OSError, KeyError, ValueError, TypeError, URLError, rio.errors.RasterioError) as exc:
        parser.exit(1, f"Neuspješna priprema. {exc}\n")


if __name__ == "__main__":
    main()
