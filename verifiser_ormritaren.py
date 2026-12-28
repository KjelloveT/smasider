#!/usr/bin/env python3
"""Verifiser opplæringsmodulane i Ormritaren.

Køyrer alt innhaldet i staden for å lese det. Eit oppgåvesett som ser rett ut
og er gale er verre enn ingen oppgåver: eleven får raudt på ei løysing som er
rett, eller grønt på ei som ikkje er det, og har ingen måte å vite kven som
tek feil.

Skriptet bruker **den same rettemotoren som elevane** — `ormritaren/py/_test.py`
blir importert, ikkje skriven om. Ein kopi ville før eller seinare kome i
utakt, og då hadde vi verifisert noko anna enn det som faktisk køyrer.

Det som blir sjekka:

  * kvar løysing passerer sine eigne testar
  * kvar startkode feilar minst éin test — elles er oppgåva løyst på førehand
  * kvar les-oppgåve har rett fasit, kontrollert mot faktisk utskrift eller
    mot feiltypen koden kastar
  * ingen distraktor i ei les-oppgåve er òg rett
  * oppgåver som bruker `random` blir køyrde fleire gonger, så toleransar som
    er litt for stramme blir oppdaga her og ikkje i eit klasserom
  * kvar leksjon har løype med mål og steg

Køyr:  python verifiser_ormritaren.py
       python verifiser_ormritaren.py sannsyn      (berre éin modul)
"""

import ast
import io
import json
import contextlib
import importlib.util
from itertools import permutations, product
import sys
import types
from pathlib import Path

ROT = Path(__file__).parent
MODULMAPPE = ROT / "ormritaren" / "moduler"
GJENTAK_TILFELDIG = 5          # køyringar per oppgåve som bruker random
TIDSGRENSE_STEG = 2_000_000    # bytecode-steg før vi kallar det ei evig løkke


def legg_inn_grafikk():
    """Bruk Agg og den same skilpadda som i nettlesaren, med lokal mottakar."""
    import matplotlib

    matplotlib.use("Agg")
    bridge = types.ModuleType("_ormbru")
    bridge.teikn = lambda commands: None
    sys.modules["_ormbru"] = bridge
    sys.path.insert(0, str(ROT / "ormritaren" / "py"))


def hent_rettemotor():
    """Importerer elevane sin eigen _test.py."""
    sti = ROT / "ormritaren" / "py" / "_test.py"
    spec = importlib.util.spec_from_file_location("orm_test", sti)
    motor = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(motor)
    return motor


class Rapport:
    def __init__(self):
        self.feil = []
        self.tal = dict.fromkeys(("loeysing", "startkode", "les", "loype", "doeme",
                                 "steg", "alternativ", "variant", "avvist", "oving", "kodeoving", "alternativ_kode", "motdoeme", "astra", "bruk", "bru",
                                 "terningrekkjer", "terningvariantar"), 0)

    def klag(self, modul, leksjon, oppgave, kva, detalj=""):
        self.feil.append((modul, leksjon, oppgave, kva, detalj))

    def tel(self, kva):
        self.tal[kva] += 1


def køyr_med_grense(fn):
    """Køyrer fn med ei grense på tal bytecode-steg.

    Ein startkode kan innehalde ei løkke som aldri sluttar — det har hendt, og
    då heng heile verifiseringa utan å seie kvifor. Grensa gjer at vi får ei
    tydeleg melding i staden.
    """
    resultat = {}

    def sporing(ramme, hending, arg):
        if ramme.f_code.co_filename != "<program>":
            return None
        sporing.steg += 1
        if sporing.steg > TIDSGRENSE_STEG:
            raise TimeoutError("køyrde for lenge — ei løkke som aldri sluttar?")
        return sporing

    sporing.steg = 0
    sys.settrace(sporing)
    try:
        resultat["verdi"] = fn()
    finally:
        sys.settrace(None)
    return resultat["verdi"]


ALTERNATIVE_PROGRAMS = {
    "input-1": 'n = int(input("Kroner? "))\nprint(n + n)',
    "loekke-1": "def sum_til(n): return n * (n + 1) // 2",
    "val-1": "def storst(a, b): return max(a, b)",
    "tilf-1": "from random import choice as vel\ndef kast(): return vel(range(1, 7))",
    "tilf-3": "from random import randrange as kast_tal\ndef kast(): return kast_tal(1, 7)",
    "hundre-3": "from random import randrange as kast\n"
                "def tel_seksarar(n): return sum(kast(1, 7) == 6 for _ in range(n))",
    "utan-3": "from random import randrange as trekk\n"
              "def to_raude(n):\n    treff = 0\n    for _ in range(n):\n"
              "        plassar = ['raud'] * 3 + ['blaa'] * 2\n"
              "        fyrste = plassar.pop(trekk(len(plassar)))\n"
              "        andre = plassar.pop(trekk(len(plassar)))\n"
              "        treff += fyrste == andre == 'raud'\n    return treff / n",
    "bilete-3": "from matplotlib import pyplot as p\n"
                "f, ax = p.subplots()\nax.bar([1, 2, 3], [80, 81, 83])\n"
                "ax.set_ylim( 0, 100 )\np.show()",
    "koord-3": "from turtle import Turtle as Penn\n"
               "penn = Penn()\npenn.up()\npenn.goto(-200, 0)\npenn.down()\npenn.forward(400)",
    "saml-f-3": "import matplotlib.pyplot as p\n"
                "x = list(range( 1, 11 ))\np.plot(x, [10 / v for v in x])\np.show()",
}
INCORRECT_PROGRAMS = {
    "var-1": "sider = 12\nbokstavar = 300\nprint(3600)",
    "input-1": 'print("Kor mange kroner? 12\\n24")',
    "mat-1": "def er_partal(tal): return 1 - tal % 2",
    "lik6-1": "def loys(maal): return (maal+3)//5 if (maal+3)%5 == 0 else None",
    "reg-1": "def pris(ordinaer, tal): return str(0.8 * ordinaer * tal)",
    "snitt-1": "from statistics import mean as snitt",
    "type-1": "from statistics import mode as finn_typetal",
    "saml-3": "def billegast(tilbod): return 'A'",
    "diag-3": "# plt.show()",
    "bilete-3": "# plt.show() plt.ylim(0",
    "koord-3": "# penup pendown",
    "graf-3": "print([-9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11])",
    "saml-f-3": "import matplotlib.pyplot as p\nx = list(range( 1, 11 ))\np.plot(x, x)\np.show()",
}


def probability_regressions(task):
    """Astra sine motdøme og alle 32 ordningar av fem kuler, per oppgåve."""
    id_ = task["id"]
    reference = task.get("loeysing", "")
    if id_ in ("med-1", "med-3", "utan-1", "utan-3"):
        expected_red = 4 if id_ == "med-1" else 3
        lines = reference.splitlines()
        line = next(line for line in lines if line.startswith("eske = "))
        for colours in product(("raud", "blaa"), repeat=5):
            code = reference.replace(line, f"eske = {list(colours)!r}")
            yield "".join(colour[0] for colour in colours), code, colours.count("raud") == expected_red
        other = reference.replace('"raud"', '"MIDLERTIDIG"').replace('"blaa"', '"raud"').replace('"MIDLERTIDIG"', '"blaa"')
        assert other != reference
        yield "bytte om fargane og telje feil farge", other, False
        if id_.startswith("utan-"):
            victim = "    trekk = random.sample(eske, 2)"
            replacement = "    trekk = [random.choice(eske), random.choice(eske)]"
            assert victim in reference
            yield "med tilbakelegging i staden", reference.replace(victim, replacement), False
    if id_ in ("tilf-1", "tilf-3"):
        yield "omvend rekkje", "from random import choice\ndef kast(): return choice([6,5,4,3,2,1])", True
        yield "desimal", "from random import randint\ndef kast(): return randint(1,6) + 0.5", False
        yield "heiltalsverdi med float-type", "from random import randint\ndef kast(): return float(randint(1,6))", False
        yield "skeiv terning", "from random import choice\ndef kast(): return choice([1,2,3,4,4,6])", False
        yield "ulikt sannsyn", "from random import randrange\ndef kast(): return randrange(7) % 6 + 1", False
    if id_ == "teo-1":
        result = reference.replace("== 6", ">= 5")
        assert result != reference
        yield "femmarar tel òg", result, False


def dice_order_regressions(task):
    """Kvar rekkjefølgje og representative alternativ for seks terningflater."""
    if not any(test.get("terning") for test in task.get("testar", [])):
        return
    reference = task["loeysing"]
    call = "random.randint(1, 6)"
    assert call in reference, task["id"]
    yield "randint frå referansen", reference, True
    for faces in permutations(range(1, 7)):
        yield "rekkje " + str(faces), reference.replace(call, f"random.choice({list(faces)})"), True
    for label, expression, expected in (
        ("minkande rn", "random.randrange(6, 0, -1)", True),
        ("nullbasert rn", "random.randrange(6) + 1", True),
        ("duplikat", "random.choice([1, 2, 3, 4, 4, 6])", False),
        ("utanfor terningen", "random.choice([1, 2, 3, 4, 5, 7])", False),
        ("desimaltype", "random.choice([1., 2., 3., 4., 5., 6.])", False),
        ("boolsk flate", "random.choice([True, 2, 3, 4, 5, 6])", False),
        ("skeiv fordeling", "random.randrange(7) % 6 + 1", False),
    ):
        yield label, reference.replace(call, expression), expected


def sjekk_kode_oppgave(motor, o, rapport, m_id, l_id):
    """skriv og rett: løysinga skal passere, startkoden skal feile."""
    testar_json = json.dumps(o["testar"])
    tilfeldig = "random" in o.get("loeysing", "")
    rundar = GJENTAK_TILFELDIG if tilfeldig else 1

    if "loeysing" in o:
        rapport.tel("loeysing")
        for runde in range(rundar):
            try:
                svar = json.loads(køyr_med_grense(
                    lambda: motor.koyr_testar(o["loeysing"], testar_json)))
            except TimeoutError as e:
                rapport.klag(m_id, l_id, o["id"], "LØYSINGA HENG", str(e))
                break
            daarleg = [r for r in svar if not r["ok"]]
            if daarleg:
                kva = "LØYSINGA FEILAR"
                if tilfeldig and runde > 0:
                    kva = f"LØYSINGA FEILAR AV OG TIL (runde {runde + 1}/{rundar})"
                rapport.klag(m_id, l_id, o["id"], kva,
                             "; ".join(d.get("melding", "") for d in daarleg))
                break

        variant = ast.unparse(ast.parse(o["loeysing"]))
        rapport.tel("variant")
        if not all(r["ok"] for r in json.loads(køyr_med_grense(
                lambda: motor.koyr_testar(variant, testar_json)))):
            rapport.klag(m_id, l_id, o["id"], "FORMATVARIANT AVVIST")

    for exercise in o.get("kodeoving", []):
        rapport.tel("kodeoving")
        reference = exercise.get("referanse", o.get("loeysing"))
        outcome = json.loads(køyr_med_grense(
            lambda: motor.koyr_testar(reference, json.dumps([exercise]))))
        if not outcome[0]["ok"]:
            rapport.klag(m_id, l_id, o["id"], "KODEØVING FEILAR", outcome[0].get("melding"))

    for invalid in ("", "if : # plt.show()"):
        rapport.tel("avvist")
        if all(r["ok"] for r in json.loads(køyr_med_grense(
                lambda: motor.koyr_testar(invalid, testar_json)))):
            rapport.klag(m_id, l_id, o["id"], "UGYLDIG PROGRAM GODTEKE")

    alternative = ALTERNATIVE_PROGRAMS.get(o["id"])
    if alternative:
        rapport.tel("alternativ_kode")
        result = json.loads(køyr_med_grense(lambda: motor.koyr_testar(alternative, testar_json)))
        if not result or not all(item["ok"] for item in result):
            rapport.klag(m_id, l_id, o["id"], "ALTERNATIV KODE AVVIST", str(result))
    incorrect = INCORRECT_PROGRAMS.get(o["id"])
    if m_id == "sannsyn":
        first = o["testar"][0]
        incorrect = f"def {first['fn']}(*args): return {first['vent']!r}"
    if incorrect:
        rapport.tel("motdoeme")
        result = json.loads(køyr_med_grense(lambda: motor.koyr_testar(incorrect, testar_json)))
        if not result or all(item["ok"] for item in result):
            rapport.klag(m_id, l_id, o["id"], "MOTDØMET VART GODKJENT", str(result))

    for label, code, expected in probability_regressions(o):
        rapport.tel("astra")
        cases = json.loads(køyr_med_grense(lambda: motor.koyr_testar(code, testar_json)))
        if (bool(cases) and all(item["ok"] for item in cases)) != expected:
            rapport.klag(m_id, l_id, o["id"], f"ASTRA-PRØVA {label} FEILAR", str(cases))

    dice_tests = json.dumps(o["testar"] + o.get("kodeoving", []))
    for label, code, expected in dice_order_regressions(o):
        rapport.tel("terningrekkjer" if label.startswith("rekkje ") else "terningvariantar")
        cases = json.loads(køyr_med_grense(lambda: motor.koyr_testar(code, dice_tests)))
        if (bool(cases) and all(item["ok"] for item in cases)) != expected:
            rapport.klag(m_id, l_id, o["id"], f"TERNINGPRØVA {label} FEILAR", str(cases))

    if "startkode" in o:
        rapport.tel("startkode")
        try:
            svar = json.loads(køyr_med_grense(
                lambda: motor.koyr_testar(o["startkode"], testar_json)))
        except TimeoutError as e:
            rapport.klag(m_id, l_id, o["id"], "STARTKODEN HENG", str(e))
            return
        if all(r["ok"] for r in svar):
            rapport.klag(m_id, l_id, o["id"], "STARTKODEN PASSERER ALT",
                         "oppgåva er løyst på førehand")


def køyr_og_fang(kode, stdin_svar=None):
    """Køyrer kode og gjev (utskrift, feiltypenamn eller None)."""
    modul = types.ModuleType("__main__")
    modul.__dict__["__name__"] = "__main__"
    att = list(stdin_svar or [])

    def _input(prompt=""):
        svar = att.pop(0) if att else ""
        # Skriv same samtalen som arbeidsflata viser eleven: ledeteksten slik
        # CPython sjølv skriv han, og så svaret, slik eit terminalvindauge
        # ekkar det du tastar. Då er ein fasit kopiert rett frå utskrifta
        # i editoren den same teksten som rettinga samanliknar mot.
        print(f"{prompt}{svar}")
        return svar

    modul.__dict__["input"] = _input

    ut = io.StringIO()
    try:
        with contextlib.redirect_stdout(ut):
            exec(compile(kode, "<program>", "exec"), modul.__dict__)  # noqa: S102
    except BaseException as e:  # noqa: BLE001
        return ut.getvalue(), type(e).__name__
    return ut.getvalue(), None


def normaliser(t):
    return "\n".join(linje.rstrip() for linje in str(t).strip().splitlines())


def passar(kode, fasit, stdin_svar):
    """Stemmer dette alternativet med det koden faktisk gjer?"""
    utskrift, feiltype = køyr_og_fang(kode, stdin_svar)
    if normaliser(utskrift) == normaliser(fasit):
        return True
    # Nokre les-oppgåver spør kva slags feil koden gjev, ikkje kva han skriv ut.
    return bool(feiltype) and normaliser(fasit) == feiltype


def sjekk_les_oppgave(o, rapport, m_id, l_id):
    rapport.tel("les")
    stdin_svar = o.get("stdin")
    fasit = o["alternativ"][o["rett"]]

    if not passar(o["kode"], fasit, stdin_svar):
        utskrift, feiltype = køyr_og_fang(o["kode"], stdin_svar)
        rapport.klag(m_id, l_id, o["id"], "FASITEN STEMMER IKKJE",
                     f"markert «{fasit}», men koden gav "
                     f"«{normaliser(utskrift) or feiltype}»")
        return

    for exercise in o.get("oving", []):
        rapport.tel("oving")
        if not passar(exercise["kode"], exercise["vent"], exercise.get("stdin")):
            rapport.klag(m_id, l_id, o["id"], "ØVINGSFASIT STEMMER IKKJE")

    # Ein distraktor som òg er rett gjer oppgåva umogleg å svare rett på.
    for i, alt in enumerate(o["alternativ"]):
        rapport.tel("alternativ")
        if i == o["rett"]:
            continue
        if passar(o["kode"], alt, stdin_svar):
            rapport.klag(m_id, l_id, o["id"], "TVETYDIG",
                         f"alternativ «{alt}» stemmer òg")


def sjekk_undervisningskode(kode, expected, rapport, modul, lesson, part):
    from matplotlib import pyplot as plt

    try:
        _, error = køyr_med_grense(lambda: køyr_og_fang(kode, ["4"] * 10))
    finally:
        plt.close("all")
    if error != expected:
        rapport.klag(modul, lesson, "", f"{part} GAV UVENTA RESULTAT",
                     f"Venta {expected or 'inga feilmelding'}, fekk {error or 'inga feilmelding'}")


def sjekk_modul(motor, sti, rapport):
    data = json.loads(sti.read_text(encoding="utf-8"))
    m_id = data["id"]

    for leksjon in data["leksjonar"]:
        l_id = leksjon["id"]

        if leksjon.get("doeme"):
            rapport.tel("doeme")
            expected = "NameError" if l_id == "feilmeldingar" else None
            sjekk_undervisningskode(leksjon["doeme"]["kode"], expected, rapport, m_id, l_id, "DØMET")

        loype = leksjon.get("loype")
        rapport.tel("loype")
        if not loype:
            rapport.klag(m_id, l_id, "", "MANGLAR LØYPE")
        else:
            if not loype.get("maal"):
                rapport.klag(m_id, l_id, "", "LØYPE UTAN MÅL")
            if not loype.get("steg"):
                rapport.klag(m_id, l_id, "", "LØYPE UTAN STEG")

            for index, step in enumerate(loype.get("steg", []), 1):
                rapport.tel("steg")
                expected = {1: "SyntaxError", 3: "NameError"}.get(index) if l_id == "feilmeldingar" else None
                sjekk_undervisningskode(step["kode"], expected, rapport, m_id, l_id, f"STEG {index}")

        for o in leksjon.get("oppgaver", []):
            if o["type"] == "les":
                sjekk_les_oppgave(o, rapport, m_id, l_id)
            else:
                sjekk_kode_oppgave(motor, o, rapport, m_id, l_id)

    return len(data["leksjonar"])


def sjekk_bruk_og_bruer(motor, modules, rapport):
    support = json.loads((MODULMAPPE / "bruer.json").read_text())
    selected = {lesson["id"] for entry in modules
                for lesson in json.loads((MODULMAPPE / entry["fil"]).read_text())["leksjonar"]}
    for id_, task in support["apply"].items():
        if id_ not in selected:
            continue
        tests = json.dumps(task["testar"])
        result = json.loads(køyr_med_grense(lambda: motor.koyr_testar(task["loeysing"], tests)))
        starter = json.loads(køyr_med_grense(lambda: motor.koyr_testar(task["startkode"], tests)))
        rapport.tel("bruk")
        hints = task.get("hint", [])
        if len(hints) != 4 or len(set(hints)) != 4 or not all(hints):
            rapport.klag("bruer", id_, "", "BRUKSOPPGÅVA TRENG FIRE ULIKE HINT")
        if not all(test["ok"] for test in result) or all(test["ok"] for test in starter):
            rapport.klag("bruer", id_, "", "BRUKSOPPGÅVA FEILAR", str(result))
    for name, (_, _, example, _, solution, output, *errors) in support["cards"].items():
        _, error = køyr_og_fang(example)
        answer, failure = køyr_og_fang(solution)
        rapport.tel("bru")
        if error != (errors[0] if errors else None) or failure or normaliser(answer) != normaliser(output):
            rapport.klag("bruer", name, "", "BRUA FEILAR", str((error, answer, failure)))


def main():
    legg_inn_grafikk()
    motor = hent_rettemotor()
    katalog = json.loads((MODULMAPPE / "index.json").read_text(encoding="utf-8"))

    vil_ha = sys.argv[1:]
    modular = [m for m in katalog["modular"]
               if m.get("klar") is not False
               and (not vil_ha or m["id"] in vil_ha)]

    if not modular:
        print("Fann ingen modular å sjekke.")
        return 1

    rapport = Rapport()
    print()
    for m in modular:
        tal = sjekk_modul(motor, MODULMAPPE / m["fil"], rapport)
        print(f"  {m['tittel']:<22} {tal} leksjonar")

    sjekk_bruk_og_bruer(motor, modular, rapport)
    t = rapport.tal
    print()
    print(f"  {t['loeysing']} løysingar, {t['startkode']} startkodar, "
          f"{t['les']} les-oppgåver ({t['alternativ']} alternativ)")
    print(f"  {t['doeme']} døme, {t['loype']} løyper, {t['steg']} løypesteg")
    print(f"  {t['variant']} formatvariantar og {t['avvist']} tomme eller ugyldige program")
    print(" ", t["oving"], "nye leseøvingar og", t["kodeoving"], "nye kodeøvingar")
    print(" ", t["alternativ_kode"], "alternative program og", t["motdoeme"], "negative motdøme")
    print(" ", t["astra"], "Astra-regresjonar, med alle 32 fargerekkjene for kvar av fire oppgåver")
    print(" ", t["terningrekkjer"], "terningrekkjer og", t["terningvariantar"], "andre terningvariantar")
    print(" ", t["bruk"], "bruksoppgåver,", t["bru"], "forkunnskapsbruer")
    print()

    if rapport.feil:
        print(f"  {len(rapport.feil)} problem:")
        print()
        for m_id, l_id, o_id, kva, detalj in rapport.feil:
            stad = f"{m_id}/{l_id}" + (f"/{o_id}" if o_id else "")
            print(f"    {stad}")
            print(f"      {kva}" + (f" — {detalj}" if detalj else ""))
        print()
        return 1

    print("  Alt i orden.")
    print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
