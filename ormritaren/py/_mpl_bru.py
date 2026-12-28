"""Koplar matplotlib til grafikkruta i Ormritaren.

Blir køyrd berre når matplotlib faktisk er lasta inn.

matplotlib i nettlesaren har ingen skjerm å teikne på, så vi bruker AGG —
same rasteriseringa som når du lagrar ei fil — og sender PNG-en til
hovudtråden. `plt.show()` blir patcha til å gjere nettopp det, slik at
programma elevane finn i lærebøker og på nettet verkar uendra.
"""

import base64
import io
import json
import math

import matplotlib

matplotlib.use("AGG")

import matplotlib.pyplot as _plt  # noqa: E402 — må kome etter use()

from _ormbru import vis_bilete as _vis_bilete  # noqa: E402


def _number(value):
    value = float(value)
    return value if math.isfinite(value) else None


def _axis_data(axes):
    series = []
    for line in axes.lines:
        if line.get_visible():
            x = line.get_xdata(orig=False)
            y = line.get_ydata(orig=False)
            series.append({"name": line.get_label(), "kind": "linje", "count": len(x),
                           "points": [[_number(a), _number(b)] for a, b in zip(x[:40], y[:40])]})
    for container in axes.containers:
        if isinstance(container, matplotlib.container.BarContainer):
            bars = [bar for bar in container.patches if bar.get_visible()]
            series.append({"name": container.get_label(), "kind": "søyle", "count": len(bars),
                           "points": [[_number(bar.get_x() + bar.get_width() / 2),
                                       _number(bar.get_height())] for bar in bars[:40]]})
    for collection in axes.collections:
        if isinstance(collection, matplotlib.collections.PathCollection) and collection.get_visible():
            offsets = collection.get_offsets()
            series.append({"name": collection.get_label(), "kind": "punkt", "count": len(offsets),
                           "points": [[_number(a), _number(b)] for a, b in offsets[:40]]})
    return {"title": axes.get_title(), "x": axes.get_xlabel(), "y": axes.get_ylabel(),
            "xlim": [_number(a) for a in axes.get_xlim()], "ylim": [_number(a) for a in axes.get_ylim()],
            "series": series}


def _show(*a, **k):
    for nummer in _plt.get_fignums():
        figur = _plt.figure(nummer)
        buffer = io.BytesIO()
        # bbox_inches='tight' fjernar den brede kvite ramma som elles gjer
        # figuren liten i ei smal grafikkrute.
        figur.savefig(buffer, format="png", dpi=100, bbox_inches="tight")
        _vis_bilete(base64.b64encode(buffer.getvalue()).decode("ascii"),
                    json.dumps([_axis_data(axes) for axes in figur.axes if axes.get_visible()]))
    _plt.close("all")


_plt.show = _show
