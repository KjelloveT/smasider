"""Retting av oppgåver i Ormritaren.

Køyrer elevens kode og sjekkar resultatet mot testane frå oppgåvefila.

Kvar test køyrer koden **på nytt i ein fersk modul**. Det er med vilje: elles
kunne ein variabel frå test 1 gjere at test 2 gjekk gjennom utan at koden
eigentleg var rett — og då rettar vi feil svar til grønt, som er verre enn å
ikkje rette i det heile.
"""

import ast
import builtins
import contextlib
import io
from itertools import product
import random
import json
import math
import sys
import traceback
import types

PROGRAM_FILE = "<program>"


def _ferskt_program(program, test):
    """Køyr eit kompilert program i ein ny modul med førehandsvalde svar."""
    modul = types.ModuleType("__main__")
    modul.__file__ = PROGRAM_FILE
    previous_main = sys.modules.get("__main__")
    sys.modules["__main__"] = modul

    answers = iter(test.get("stdin") or [])
    answer_count = 0

    def input_answer(prompt=""):
        nonlocal answer_count
        try:
            answer = next(answers)
        except StopIteration:
            raise EOFError("Programmet bad om fleire svar enn prøva har.") from None
        answer_count += 1
        if not test.get("berre_utskrift"):
            print(f"{prompt}{answer}")
        return answer

    modul.__builtins__ = {**vars(builtins), "input": input_answer}
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(program, modul.__dict__)  # noqa: S102
    finally:
        if previous_main is None:
            del sys.modules["__main__"]
        else:
            sys.modules["__main__"] = previous_main

    return modul, out.getvalue(), answer_count


def _normaliser(tekst):
    """Samanlikning av utskrift skal ikkje stå og falle på mellomrom på slutten."""
    linjer = [linje.rstrip() for linje in str(tekst).strip().splitlines()]
    return "\n".join(linjer)


def _kall(fn, args):
    """Kallar elevens funksjon og held utskrifta hans for seg sjølv.

    Sjølve programmet blir køyrt med omdirigert stdout, men kallet skjedde
    utanfor — så ein funksjon med `print` inni sende teksten rett i
    utskriftsruta medan oppgåva vart retta. Eleven fekk då tilfeldige tal i
    ruta som ikkje kom frå hans eiga køyring.
    """
    with contextlib.redirect_stdout(io.StringIO()):
        return fn(*args)


def _hent_funksjon(modul, namn):
    fn = modul.__dict__.get(namn)
    if fn is None:
        return None, f"Fann ingen funksjon som heiter {namn}. Har du stava namnet likt?"
    if not callable(fn):
        return None, f"{namn} finst, men er ikkje ein funksjon."
    return fn, None


def _die_position(frame, face):
    """Return the position of the requested face in the actual random call.

    The test controls faces, not storage order. An index range 0–5 is valid
    for programs that add one or use the result as an index themselves.
    """
    if frame.f_globals is not random.__dict__:
        raise ValueError("Bruk eit avgrensa terningkast med choice, randint eller randrange.")
    if frame.f_code.co_name == "choice":
        faces = tuple(frame.f_locals["seq"])
    elif frame.f_code.co_name == "randint":
        # Python 3.14 may call _randbelow directly rather than via randrange.
        start = frame.f_locals["a"]
        stop = frame.f_locals["b"]
        faces = tuple(range(start, stop + 1))
    elif frame.f_code.co_name == "randrange":
        start = frame.f_locals["start"]
        stop = frame.f_locals["stop"]
        step = frame.f_locals["step"]
        faces = tuple(range(start) if stop is None else range(start, stop, step))
    else:
        raise ValueError("Trekket skal velje éi av seks like sannsynlege terningflater.")

    if all(type(value) is int for value in faces):
        if sorted(faces) == list(range(1, 7)):
            return faces.index(face)
        if sorted(faces) == list(range(6)):
            return faces.index(face - 1)
    raise ValueError("Terningen skal ha seks ulike heiltalsflater med same sjanse.")


@contextlib.contextmanager
def _controlled_draws(draws, red_count=None, die_faces=False):
    """Feed zero-based outcomes to the bounded draws in random's standard API."""
    if draws is None:
        yield
        return

    index = 0
    generator = random._inst
    previous = generator._randbelow

    def draw(bound):
        nonlocal index
        if index == len(draws):
            raise ValueError("Programmet trekte fleire tilfeldige verdiar enn prøva venta.")
        expected_bound, outcome = draws[index]
        index += 1
        if bound != expected_bound:
            raise ValueError(f"Trekket hadde {bound} moglege utfall, venta {expected_bound}.")
        if die_faces:
            return _die_position(sys._getframe(1), outcome + 1)
        if red_count is not None and bound == 5:
            # choice og sample får den faktiske eska. Lågare nivå, til dømes
            # randrange og pop, blir prøvd med uttømmande posisjonskombinasjonar.
            caller = sys._getframe(1)
            if caller.f_globals is random.__dict__:
                population = {
                    "choice": "seq",
                    "sample": "population",
                }.get(caller.f_code.co_name)
                values = caller.f_locals.get(population) if population else None
                if isinstance(values, (list, tuple, range)):
                    aliases = {"raud": "raud", "blaa": "blå", "blå": "blå"}
                    colours = [aliases.get(value.casefold()) if type(value) is str else None
                               for value in values]
                    if None not in colours and colours.count("raud") != red_count:
                        raise ValueError("Eska har feil tal på raude og blå kuler ved trekket.")
        return outcome

    generator._randbelow = draw
    try:
        yield
        if index != len(draws):
            raise ValueError(f"Programmet gjorde {index} tilfeldige trekk, venta {len(draws)}.")
    finally:
        generator._randbelow = previous


def _same_answer(actual, expected):
    if type(actual) is bool or type(expected) is bool:
        return type(actual) is type(expected) and actual == expected
    if isinstance(actual, (list, tuple)) and isinstance(expected, (list, tuple)):
        return (len(actual) == len(expected)
                and all(_same_answer(a, e) for a, e in zip(actual, expected)))
    if isinstance(actual, dict) and isinstance(expected, dict):
        return (actual.keys() == expected.keys()
                and all(_same_answer(actual[key], value) for key, value in expected.items()))
    return actual == expected


def _point_close(actual, expected):
    return len(actual) == len(expected) and all(
        math.isclose(float(a), float(e), rel_tol=1e-9, abs_tol=1e-9)
        for a, e in zip(actual, expected)
    )


def _points_close(actual, expected):
    return len(actual) == len(expected) and all(
        _point_close(a, e) for a, e in zip(actual, expected)
    )


def _method_test(modul, test):
    fn, error = _hent_funksjon(modul, test["fn"])
    if error:
        return {"ok": False, "metode": True, "melding": error}

    args = test["args"]
    method = test["metode"]
    previous_profile = sys.getprofile()
    previous_trace = sys.gettrace()
    calls = set()
    found_counts = False
    expected_counts = {}
    if method == "ordbok":
        for item in args[0]:
            expected_counts[item] = expected_counts.get(item, 0) + 1

    def profile(frame, event, arg):
        if frame.f_code.co_filename == PROGRAM_FILE and event == "c_call":
            if arg is builtins.sum or arg is builtins.len:
                calls.add(arg)
        if event == "call" and frame.f_globals.get("__name__") == "statistics":
            calls.add("statistics")

    def trace(frame, event, arg):
        nonlocal found_counts
        if previous_trace is not None:
            previous_trace(frame, event, arg)
        if frame.f_code.co_filename != PROGRAM_FILE:
            return None
        if event in ("line", "return"):
            found_counts |= any(
                isinstance(value, dict) and value == expected_counts
                for value in frame.f_locals.values()
            )
        return trace

    try:
        sys.setprofile(profile)
        if method == "ordbok":
            sys.settrace(trace)
        _kall(fn, args)
    finally:
        sys.setprofile(previous_profile)
        if method == "ordbok":
            sys.settrace(previous_trace)
    if method == "sum_og_len":
        ok = builtins.sum in calls and builtins.len in calls
        message = "Bruk både sum og len medan funksjonen køyrer."
    else:
        ok = found_counts
        message = "Vis oppteljinga i ei ordbok med tala som nøklar."
    if "statistics" in calls:
        ok = False
        message = "Gjer utrekninga i funksjonen utan å kalle statistics."
    return {"ok": ok, "metode": True, "melding": message}


def _figure_test(program, test):
    from matplotlib import pyplot as plt

    shown = []
    visited = plt.show

    def show(*args, **kwargs):
        for number in plt.get_fignums():
            for axes in plt.figure(number).axes:
                if not axes.get_visible():
                    continue
                bars = sorted(
                    (bar.get_x() + bar.get_width() / 2, bar.get_height())
                    for bar in axes.patches if bar.get_visible() and bar.get_width() > 0
                    and math.isclose(bar.get_y(), 0, abs_tol=1e-9)
                )
                lines = [list(zip(line.get_xdata(), line.get_ydata())) for line in axes.lines
                         if line.get_visible() and line.get_alpha() != 0
                         and line.get_linestyle() not in ("None", " ", "")]
                shown.append((axes.get_xlim(), axes.get_ylim(), bars, lines))
        plt.close("all")

    plt.close("all")
    plt.show = show
    try:
        _ferskt_program(program, test)
    finally:
        plt.show = visited
        plt.close("all")

    expected = test["vent"]
    for xlim, ylim, bars, lines in shown:
        if "ylim" in test and not _point_close(ylim, test["ylim"]):
            continue
        if not all(min(xlim) <= x <= max(xlim) and min(ylim) <= y <= max(ylim)
                   for x, y in expected):
            continue
        if test["form"] == "soyler" and _points_close(bars, expected):
            return {"ok": True}
        if test["form"] == "linje" and any(
            _points_close(points, expected) or _points_close(points[::-1], expected)
            for points in lines
        ):
            return {"ok": True}

    message = "Programmet må vise ein figur." if not shown else (
        "Sjekk punkta eller søylehøgdene og kontroller at aksane viser alle verdiane."
    )
    if "ylim" in test:
        message += f" Y-aksen skal gå frå {test['ylim'][0]} til {test['ylim'][1]}."
    return {"ok": False, "melding": message}


def _turtle_test(program, test):
    import turtle

    events = []
    previous = (turtle._teikn, turtle._BUFFER, turtle._standard)
    turtle._teikn = events.extend
    turtle._BUFFER = []
    turtle._standard = None
    try:
        _ferskt_program(program, test)
        turtle.tøm()
    finally:
        turtle._teikn, turtle._BUFFER, turtle._standard = previous

    lines = []
    for event in events:
        if event["k"] == "tøm":
            lines.clear()
        if event["k"] == "linje":
            start = (event["x1"], event["y1"])
            end = (event["x2"], event["y2"])
            if not _point_close(start, end):
                lines.append((*start, *end))
    if _points_close(lines, test["vent"]):
        return {"ok": True}
    return {"ok": False, "melding": "Sjekk startpunkt og sluttpunkt på streken, og kva tid pennen er nede."}


def _change_initial_values(src, values):
    tree = ast.parse(src, filename=PROGRAM_FILE)
    pending = dict(values)
    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1:
            target = node.targets[0]
        elif isinstance(node, ast.AnnAssign) and node.value is not None:
            target = node.target
        else:
            continue
        if isinstance(target, ast.Name) and target.id in pending:
            node.value = ast.copy_location(ast.Constant(pending.pop(target.id)), node.value)
    if pending:
        return None
    return compile(ast.fix_missing_locations(tree), PROGRAM_FILE, "exec")


def _probability_test(program, test):
    """Enumerate positions with their correct weights, regardless of colour order."""
    bounds = test["utfallsrom"]
    modul, _, _ = _ferskt_program(program, test)
    fn, error = _hent_funksjon(modul, test["fn"])
    if error:
        return {"ok": False, "melding": error}

    def run(sequences, args):
        draws = [(bound, index) for sequence in sequences for bound, index in zip(bounds, sequence)]
        with _controlled_draws(draws, test.get("raude")):
            return _kall(fn, args)

    sequences = list(product(*(range(bound) for bound in bounds)))
    if test["modell"] == "terning":
        faces = [run([sequence], []) for sequence in sequences]
        if all(type(face) is int for face in faces) and sorted(faces) == list(range(1, bounds[0] + 1)):
            return {"ok": True}
        return {"ok": False, "melding": "Alle sidene skal vere heiltal frå 1 til "
                + str(bounds[0]) + " og ha same sjanse."}

    hits = {}
    for sequence in sequences:
        result = run([sequence], [1])
        if type(result) not in (int, float) or result not in (0, 1):
            return {"ok": False, "melding": "Éin runde skal gje delen 0 ved bom og 1 ved treff."}
        hits[sequence] = result
    if sum(hits.values()) != test["vent"]:
        return {"ok": False, "melding": "Sjekk kor mange kuler det er av kvar farge, "
                "og kva kombinasjonar som tel som treff."}

    # Sjekk både alle plassar og nye seriar som gjentek den same plassen.
    # Tala i dei korte seriane følgjer av utfalla i enkeltrundane ovanfor.
    miss = next(seq for seq, hit in hits.items() if not hit)
    hit = next(seq for seq, value in hits.items() if value)
    for series in (sequences, [miss, hit, hit], [hit, miss, miss, miss]):
        fraction = run(series, [len(series)])
        expected = sum(hits[sequence] for sequence in series) / len(series)
        if type(fraction) not in (int, float) or not math.isclose(fraction, expected, abs_tol=1e-9):
            return {"ok": False, "melding": "Tel treff i alle rundane og del på talet på rundar."}
    return {"ok": True}


def _ein_test(src, program, test):
    typ = test.get("type")
    if typ == "sannsyn":
        return _probability_test(program, test)
    if typ == "figur":
        return _figure_test(program, test)
    if typ == "turtle":
        return _turtle_test(program, test)
    if test.get("endre_startverdi"):
        program = _change_initial_values(src, test["endre_startverdi"])
        if program is None:
            return {"ok": False, "metode": True, "melding": "Gje variablane startverdiar på kvar si linje."}
    modul, utskrift, answer_count = _ferskt_program(program, test)
    for name, expected in test.get("variablar", {}).items():
        if not _same_answer(modul.__dict__.get(name), expected):
            return {"ok": False, "metode": True,
                    "melding": f"Variabelen {name} skal ha verdien {expected}."}
    if typ == "metode":
        return _method_test(modul, test)

    if typ == "inneheld":
        if test["vent"] in src:
            return {"ok": True}
        return {"ok": False,
                "melding": test.get("grunn", f"Koden må innehalde «{test['vent']}»")}

    if typ == "koyrer":
        # Ingen fasit — vi sjekkar berre at koden går gjennom utan å kaste.
        # Redigeringsverktøyet bruker denne på løypestega, der det ikkje finst
        # noko rett svar, berre eit krav om at koden faktisk køyrer.
        return {"ok": True}

    if typ == "utskrift":
        fekk = _normaliser(utskrift)
        vente = _normaliser(test["vent"])
        if test.get("berre_utskrift") and answer_count != len(test.get("stdin", [])):
            return {"ok": False, "melding": "Programmet må lese inn alle svara i prøva."}
        if fekk == vente:
            return {"ok": True}
        return {"ok": False, "melding": "Utskrifta stemmer ikkje.",
                "fekk": fekk, "vente": vente}

    if typ == "kall":
        # Merk: `vent` kjem frå JSON, og der er nøklane i eit objekt alltid
        # tekst. Ei venta ordbok med talnøklar kan difor aldri bli lik det
        # elevkoden returnerer. Skal ei oppgåve sjekke ei ordbok med tal som
        # nøklar, må ho heller returnere eit tal eller ei liste — eller
        # samanliknast som utskrift.
        fn, feil = _hent_funksjon(modul, test["fn"])
        if feil:
            return {"ok": False, "melding": feil}
        fekk = _kall(fn, test.get("args", []))
        if _same_answer(fekk, test["vent"]):
            return {"ok": True}
        kall = f"{test['fn']}({', '.join(repr(a) for a in test.get('args', []))})"
        return {"ok": False, "melding": f"{kall} gav feil svar.",
                "fekk": repr(fekk), "vente": repr(test["vent"])}

    if typ == "naer":
        # For simulering: svaret er tilfeldig, så vi godtek eit intervall.
        # Å låse random.seed() i staden ville gjeve eksakt fasit, men då får
        # eleven same «tilfeldige» resultat kvar gong — og då er det ikkje
        # lenger ei simulering.
        slingring = test.get("slingring", 0.05)
        if "fn" in test:
            fn, feil = _hent_funksjon(modul, test["fn"])
            if feil:
                return {"ok": False, "melding": feil}
            fekk = _kall(fn, test.get("args", []))
        else:
            namn = test["variabel"]
            if namn not in modul.__dict__:
                return {"ok": False, "melding": f"Fann ingen variabel som heiter {namn}."}
            fekk = modul.__dict__[namn]
        if type(fekk) not in (int, float):
            return {"ok": False, "melding": "Svaret må vere eit tal.",
                    "fekk": repr(fekk), "vente": repr(test["vent"])}
        avvik = abs(fekk - test["vent"])
        if avvik <= slingring:
            return {"ok": True}
        return {"ok": False,
                "melding": f"Svaret skal liggje nær {test['vent']} (± {slingring}).",
                "fekk": repr(fekk), "vente": f"{test['vent']} ± {slingring}"}

    return {"ok": False, "melding": f"Ukjend testtype: {typ}"}


def koyr_testar(src, testar_json):
    """Køyrer alle testane. Returnerer JSON med eitt resultat per test."""
    testar = json.loads(testar_json)
    resultat = []

    try:
        program = compile(src, PROGRAM_FILE, "exec")
    except SyntaxError as exc:
        return json.dumps([{
            "ok": False, "type": type(exc).__name__,
            "melding": f"Koden har ein syntaksfeil på linje {exc.lineno}: {exc.msg}",
            "linje": exc.lineno, "stopp": True, "traceback": exc.text or "",
        }])

    for test in testar:
        try:
            with _controlled_draws(test.get("trekk"), die_faces=test.get("terning", False)):
                answer = _ein_test(src, program, test)
            resultat.append(answer)
        except BaseException as exc:  # noqa: BLE001 — elevkode kan kaste kva som helst
            eigne = [r for r in traceback.extract_tb(exc.__traceback__)
                     if r.filename == PROGRAM_FILE]
            linje = eigne[-1].lineno if eigne else None
            resultat.append({
                "ok": False, "type": type(exc).__name__,
                "melding": f"{type(exc).__name__}: {exc}",
                "linje": linje,
            })

    return json.dumps(resultat)
