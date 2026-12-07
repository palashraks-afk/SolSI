"""Great-circle distance in metres for WGS84 latitude and longitude pairs."""

from math import asin, cos, radians, sin, sqrt


def metres(a, b):
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 12_742_000 * asin(sqrt(min(1, h)))
