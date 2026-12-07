"""Cuts the WorldPop population grids used on the Community impact page.

Source: WorldPop 2020, constrained, UN-adjusted, 100 m. CC BY 4.0. doi:10.5258/SOTON/WP00685
Download the country files first, one folder, named che.tif, dnk.tif, gbr.tif:
  https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/2020/BSGM/CHE/che_ppp_2020_UNadj_constrained.tif
  (same pattern for DNK/dnk and GBR/gbr)
Then:  pip install numpy tifffile
       python model/population.py <tif folder> site/data
Each output covers the same box as the coverage grid on the page.
"""
import sys, json, numpy as np, tifffile

wp, out = sys.argv[1], sys.argv[2]
AREAS = {"zrh": ("che", 47.3769, 8.5417), "cph": ("dnk", 55.6761, 12.5683), "london": ("gbr", 51.5155, -0.12)}
for key, (c, lat, lon) in AREAS.items():
    with tifffile.TiffFile(f"{wp}/{c}.tif") as t:
        p = t.pages[0]
        sx, sy = p.tags["ModelPixelScaleTag"].value[:2]
        tp = p.tags["ModelTiepointTag"].value
        x0, y0 = tp[3], tp[4]
        a = p.asarray()
    s, w, n, e = lat - .014, lon - .021, lat + .014, lon + .021
    r0, r1 = int((y0 - n) / sy), int(np.ceil((y0 - s) / sy))
    c0, c1 = int((w - x0) / sx), int(np.ceil((e - x0) / sx))
    g = a[r0:r1, c0:c1].astype(float)
    g[~np.isfinite(g) | (g < 0)] = 0  # no-data cells hold a large negative value
    doc = {"source": "WorldPop 2020, constrained, UN-adjusted, 100 m (3 arc-second) people per cell",
           "citation": "Bondarenko M., Kerr D., Sorichetta A., Tatem A.J. 2020. WorldPop, University of Southampton. doi:10.5258/SOTON/WP00685",
           "licence": "CC BY 4.0", "url": "https://doi.org/10.5258/SOTON/WP00685",
           "north": y0 - r0 * sy, "west": x0 + c0 * sx, "dlat": sy, "dlon": sx,
           "rows": g.shape[0], "cols": g.shape[1], "people": [round(v, 1) for v in g.ravel().tolist()]}
    json.dump(doc, open(f"{out}/pop_{key}.json", "w"), separators=(",", ":"))
    print(key, g.shape, round(g.sum()))
