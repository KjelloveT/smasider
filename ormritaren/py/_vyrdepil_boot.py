"""Oppstartskode for Ormritaren.

Køyrer inne i Pyodide-workeren og gjev éin inngang: run_user_code(src).
Poenget er å halde vår eiga rigg heilt utanfor tracebacken eleven ser —
ein elev som får «File "<exec>", line 1, in run_user_code» lærer ingenting.
"""

import ast
import builtins
import inspect
import json
import sys
import traceback
import types

from _ormbru import les_linje as _les_linje

PROGRAM_FILE = "<program>"


def _input(prompt=""):
    """Erstattar builtins.input.

    Vi går utanom stdin i Emscripten med vilje. Å lese frå stdin gjev
    OSError her, og prompten hamnar i ein stdout-buffer som ikkje blir
    tømd før det kjem eit linjeskift — så eleven ser eit tomt vindauge
    utan å vite kva det er spurt om. Denne brua tek prompten med seg.
    """
    return _les_linje(str(prompt))


builtins.input = _input


def _linje(tb_liste):
    """Siste linjenummer i elevens eigen kode, om det finst eit."""
    for ramme in reversed(tb_liste):
        if ramme.filename == PROGRAM_FILE:
            return ramme.lineno
    return None


def _feil(exc):
    """Gjer eit unntak om til ein struktur JS-sida kan omsetje."""
    tb_liste = traceback.extract_tb(exc.__traceback__)
    # Berre rammer frå elevens kode — resten er vår rigg og støyar berre.
    eigne = [r for r in tb_liste if r.filename == PROGRAM_FILE]
    tekst = "".join(
        traceback.format_list(eigne)
        + traceback.format_exception_only(type(exc), exc)
    )
    return {
        "type": type(exc).__name__,
        "melding": str(exc),
        "linje": _linje(tb_liste),
        "traceback": tekst.rstrip(),
    }


def _syntaksfeil(exc):
    return {
        "type": type(exc).__name__,
        "melding": exc.msg or str(exc),
        "linje": exc.lineno,
        "traceback": "".join(
            traceback.format_exception_only(type(exc), exc)
        ).rstrip(),
    }


_SKJUL = {"__name__", "__file__", "__builtins__", "__doc__",
          "__package__", "__loader__", "__spec__"}


def variablar():
    """Verdiane eleven sat att med då programmet var ferdig.

    Modular og funksjonar er utelatne — dei er ikkje det eleven lurer på når
    noko ikkje stemmer, og ei liste med `math` og `print` ville drukna dei tre
    variablane som faktisk betyr noko.
    """
    modul = sys.modules.get("__main__")
    if modul is None:
        return "[]"

    ut = []
    for namn, verdi in modul.__dict__.items():
        if namn.startswith("_") or namn in _SKJUL:
            continue
        if isinstance(verdi, types.ModuleType) or callable(verdi):
            continue
        try:
            tekst = repr(verdi)
        except BaseException:  # noqa: BLE001 — eit __repr__ kan kaste kva som helst
            tekst = "<klarte ikkje vise verdien>"
        if len(tekst) > 300:
            tekst = tekst[:300] + " …"
        ut.append({"namn": namn, "type": type(verdi).__name__, "verdi": tekst})

    return json.dumps(ut)


def run_user_code(src):
    """Køyr elevkode i eit ferskt __main__. Returnerer JSON, eller None ved suksess."""
    modul = types.ModuleType("__main__")
    modul.__dict__["__name__"] = "__main__"
    modul.__dict__["__file__"] = PROGRAM_FILE
    sys.modules["__main__"] = modul

    try:
        kode = compile(src, PROGRAM_FILE, "exec")
    except SyntaxError as exc:
        return json.dumps(_syntaksfeil(exc))
    except ValueError as exc:
        # T.d. null-byte i kjelda.
        return json.dumps({"type": "ValueError", "melding": str(exc),
                           "linje": None, "traceback": str(exc)})

    try:
        exec(kode, modul.__dict__)
    except SystemExit:
        pass
    except KeyboardInterrupt:
        return json.dumps({"type": "KeyboardInterrupt", "melding": "avbrote",
                           "linje": None, "traceback": "Programmet vart stoppa."})
    except BaseException as exc:  # noqa: BLE001 — elevkode kan kaste kva som helst
        return json.dumps(_feil(exc))

    return None


# --- Steg for steg -------------------------------------------------------

MAKS_STEG = 4000


def _trace_value(value, depth=0):
    """Vis data utan å kalle elevdefinert __repr__ eller køyre uttrykk om att."""
    if type(value) in (str, int, float, bool, type(None)):
        try:
            return repr(value)[:200]
        except ValueError:
            return "…"
    if depth < 2 and type(value) in (list, tuple):
        opening, closing = ("[", "]") if type(value) is list else ("(", ")")
        items = [_trace_value(item, depth + 1) for item in value[:10]]
        return opening + ", ".join(items + (["…"] if len(value) > 10 else [])) + closing
    if depth < 2 and type(value) is dict:
        from itertools import islice

        items = [f"{_trace_value(key, depth + 1)}: {_trace_value(item, depth + 1)}"
                 for key, item in islice(value.items(), 10)]
        return "{" + ", ".join(items + (["…"] if len(value) > 10 else [])) + "}"
    return "<" + type(value).__name__ + ">"


def _variablar_i(ramme):
    """Same filteret som variablar(), men for éi ramme under køyring."""
    ut = []
    for namn, verdi in list(ramme.f_locals.items()):
        if namn.startswith("_") or namn in _SKJUL:
            continue
        if isinstance(verdi, types.ModuleType) or callable(verdi):
            continue
        tekst = _trace_value(verdi)
        if len(tekst) > 200:
            tekst = tekst[:200] + " …"
        item = {"namn": namn, "type": type(verdi).__name__, "verdi": tekst}
        if type(verdi) in (list, tuple):
            item["items"] = [
                _trace_value(value, 2)[:80]
                for value in verdi[:20]
            ]
            item["length"] = len(verdi)
        ut.append(item)
    return ut


def _flow_markers(src):
    """Finn tydelege blokkgrenser vi kan kjenne att utan å evaluere vilkåret."""
    markers = {}
    for node in ast.walk(ast.parse(src, filename=PROGRAM_FILE)):
        if isinstance(node, (ast.If, ast.While)) and node.test.end_lineno == node.lineno:
            if node.body[0].lineno > node.lineno and not isinstance(node.test, ast.BoolOp):
                markers[node.lineno] = ("branch", node.body[0].lineno)
        if isinstance(node, ast.For) and isinstance(node.iter, ast.Call):
            function = node.iter.func
            if isinstance(function, ast.Name) and function.id == "range":
                if node.iter.end_lineno == node.lineno and node.body[0].lineno > node.lineno:
                    markers[node.lineno] = ("range", node.body[0].lineno)
    return markers


def koyr_stegvis(src):
    """Køyrer elevkode ei linje om gongen.

    sys.settrace gjev oss eit varsel rett FØR kvar linje blir køyrd. Vi sender
    linjenummeret og variablane til hovudtråden og blokkerer der til han seier
    frå at vi kan gå vidare — same mekanismen som input() bruker.

    At varselet kjem før linja er nettopp det vi vil ha: eleven ser linja
    lyse opp, trykkjer vidare, og ser så kva ho gjorde.
    """
    from _ormbru import steg as _steg

    modul = types.ModuleType("__main__")
    modul.__dict__["__name__"] = "__main__"
    modul.__dict__["__file__"] = PROGRAM_FILE
    sys.modules["__main__"] = modul

    try:
        kode = compile(src, PROGRAM_FILE, "exec")
    except SyntaxError as exc:
        return json.dumps(_syntaksfeil(exc))

    count = 0
    frames = {}
    pending = []
    exceptions = set()
    flow = _flow_markers(src)
    loops = {}

    def sporar(ramme, hending, arg):
        nonlocal count
        # Berre elevens eigen kode. Utan dette ville vi stoppa inne i
        # biblioteka òg, og eleven hamna i kjeldekoden til random.
        if ramme.f_code.co_filename != PROGRAM_FILE:
            return None
        key = id(ramme)
        name = ramme.f_code.co_name
        if hending == "call":
            frames[key] = (None, {})
            if name != "<module>":
                pending.append({"kind": "call", "name": name})
        if hending == "exception":
            exceptions.add(key)
        if hending in ("line", "return"):
            items = _variablar_i(ramme)
            now = {item["namn"]: item for item in items}
            last, before = frames.get(key, (None, {}))
            if last in flow and hending == "line" and last != ramme.f_lineno:
                kind, body_line = flow[last]
                entered = ramme.f_lineno == body_line
                loop_key = (key, last)
                if kind == "range" and entered:
                    loops[loop_key] = loops.get(loop_key, 0) + 1
                    pending.append({"kind": kind, "line": last, "round": loops[loop_key]})
                elif kind == "range":
                    loops.pop(loop_key, None)
                    pending.append({"kind": kind, "line": last, "round": None})
                else:
                    pending.append({"kind": kind, "line": last, "taken": entered})
            for variable in dict.fromkeys((*before, *now)):
                old = before.get(variable)
                new = now.get(variable)
                if old != new:
                    pending.append({
                        "kind": "change", "name": variable, "line": last,
                        "before": None if old is None else old["verdi"],
                        "after": None if new is None else new["verdi"],
                    })
            if hending == "return":
                frames.pop(key, None)
                for loop_key in [loop_key for loop_key in loops if loop_key[0] == key]:
                    loops.pop(loop_key)
                generators = inspect.CO_GENERATOR | inspect.CO_ASYNC_GENERATOR | inspect.CO_COROUTINE
                if name != "<module>" and key not in exceptions and not ramme.f_code.co_flags & generators:
                    pending.append({"kind": "return", "name": name, "value": _trace_value(arg)[:200]})
                exceptions.discard(key)
                return sporar

            exceptions.discard(key)
            frames[key] = (ramme.f_lineno, now)
            count += 1
            if count > MAKS_STEG:
                raise RuntimeError(
                    f"Steg for steg stoppar etter {MAKS_STEG} linjer. "
                    "Programmet ditt gjer for mange steg til å følgjast slik — "
                    "prøv med færre rundar i lykkja."
                )
            # Skilpadda samlar strekar i ein buffer og sender dei i bolkar.
            # Under stegvis køyring må teikninga følgje linja, elles ser
            # eleven variablane endre seg utan at noko skjer på lerretet.
            skilpadde = sys.modules.get("turtle")
            if skilpadde is not None:
                try:
                    skilpadde.tøm()
                except BaseException:  # noqa: BLE001
                    pass
            _steg(ramme.f_lineno, json.dumps({
                "variables": items, "scope": name, "previous": pending[-12:]
            }))
            pending.clear()
        return sporar

    sys.settrace(sporar)
    try:
        exec(kode, modul.__dict__)  # noqa: S102
    except SystemExit:
        pass
    except BaseException as exc:  # noqa: BLE001
        return json.dumps(_feil(exc))
    finally:
        sys.settrace(None)

    return None
