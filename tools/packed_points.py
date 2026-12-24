"""How the track generators write control points (see src/track/packedPoints.ts).

Each coordinate of all the points is one list of whole centimetres: the first
value, then second differences (the change of the step from a point to the
next). Nothing is rounded here: the texts given are the decimals the generator
decided on ("282.18"), and a text that is not a whole number of centimetres,
or that reads as a negative zero, is refused.
"""
from decimal import Decimal


def pack(texts):
    """["282.18", "286.14", ...] -> [28218, -27822, ...]"""
    out, value, step = [], 0, 0
    for t in texts:
        cm = Decimal(t) * 100
        if cm != cm.to_integral_value() or (cm == 0 and t.strip().startswith("-")):
            raise ValueError(f"{t!r} cannot be packed: not whole centimetres, or a negative zero")
        cm = int(cm)
        out.append(cm - value - step)
        step, value = cm - value, cm
    return out


def decimals(values, places):
    """Numbers as the texts to pack, with `places` decimals; a value that rounds to zero is "0.00", never "-0.00"."""
    out = []
    for v in values:
        t = f"{v:.{places}f}"
        out.append(t.lstrip("-") if float(t) == 0 else t)
    return out


def points_ts(columns, indent="  "):
    """The `points:` entry of a TrackData literal.

    `columns`: the texts of x, z, y (and w, when the points have widths), one list each (see decimals).
    """
    rows = ",\n".join(f"{indent}  [{','.join(str(v) for v in pack(c))}]" for c in columns)
    return (f"{indent}// {len(columns[0])} points, packed: see src/track/packedPoints.ts\n"
            f"{indent}points: unpackPoints(\n{rows},\n{indent}),\n")
