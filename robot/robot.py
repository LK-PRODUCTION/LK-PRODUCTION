"""Robot de mise à jour du site LK Production.

Chaque nuit (GitHub Actions) il :
  1. lit le Google Sheet « LK Production – Site » (s'il est partagé par lien) ;
  2. récupère les chiffres YouTube (abonnés, vues, vidéos) et les vues de chaque vidéo ;
  3. ajoute les nouvelles vidéos des chaînes (LK Production, LK Beatz, artistes) sans doublon ;
  4. lit les abonnés Facebook dans le module public « Page Plugin » (sans clé) ;
  5. recopie les chiffres TikTok saisis dans l'onglet « Stats TikTok » s'ils sont plus récents,
     puis lit abonnés et J'aime dans le module public d'intégration TikTok (sans clé).
Tout ce qui manque (clé, Sheet non partagé…) est simplement sauté.
Aucune dépendance : Python 3 seul.
"""
import csv, html, io, json, os, re, shutil, subprocess, sys, time, unicodedata, urllib.parse, urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DATA = RACINE / "data"
AUJ = date.today().isoformat()
YT_KEY = os.environ.get("YT_API_KEY", "").strip()
journal = []


def log(m):
    journal.append(m)
    print(m)


def lire(nom):
    return json.loads((DATA / f"{nom}.json").read_text("utf-8"))


def ecrire(nom, obj):
    p = DATA / f"{nom}.json"
    neuf = re.sub(r"LK Production", "LK PRODUCTION", json.dumps(obj, ensure_ascii=False, indent=1) + "\n", flags=re.I)
    if p.read_text("utf-8") != neuf:
        p.write_text(neuf, "utf-8")
        log(f"✔ {nom}.json mis à jour")


def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "lk-robot"}), timeout=30) as r:
        return json.load(r)


def norm(t):
    t = unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def vid(url):
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/embed/)([\w-]{11})", str(url or ""))
    return m.group(1) if m else None


def lien(v):
    return f"https://www.youtube.com/watch?v={v}"


def nombre(x):
    try:
        return int(float(str(x).replace(" ", "").replace(",", ".")))
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- 1. Google Sheet
def onglet(sheet_id, nom):
    url = (f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:csv&headers=1&sheet="
           + urllib.parse.quote(nom))
    with urllib.request.urlopen(url, timeout=30) as r:
        texte = r.read().decode("utf-8")
    if texte.lstrip().startswith("<"):
        raise RuntimeError("le Sheet n'est pas partagé par lien")
    return [{k.strip(): (v or "").strip() for k, v in l.items() if k} for l in csv.DictReader(io.StringIO(texte))]


def depuis_sheet(sheet_id, d):
    """Remplace le contenu par celui du Sheet, en gardant les vues déjà connues."""
    try:
        t = {n: onglet(sheet_id, n) for n in
             ["Beats", "Productions", "Concepts", "Artistes", "Sorties artistes", "Services", "Stats TikTok"]}
    except Exception as e:  # noqa: BLE001
        log(f"⚠ Google Sheet ignoré ({e})")
        return None
    eng = {vid(x.get("youtube") or x.get("extrait")): {k: x[k] for k in ("vues", "likes", "commentaires") if x.get(k) is not None} for x in
            d["productions"] + d["beats"] + d["concepts"] + [s for a in d["artistes"] for s in a.get("sorties", [])]}
    eng.pop(None, None)
    vues = {k: v.get("vues") for k, v in eng.items()}

    d["beats"] = [{"nom": r["nom"], "type": r.get("type", ""), "style": r.get("style", ""), "bpm": r.get("bpm", ""),
                   "prix": nombre(r.get("prix_licence")) or 30000, "prix_exclusif": nombre(r.get("prix_exclusif")) or 80000,
                   "extrait": r.get("lien_youtube", ""), "disponible": (r.get("disponible") or "oui").lower()}
                  for r in t["Beats"] if r.get("nom")]
    d["anciennes_productions"] = d["productions"]
    d["productions"] = [{"titre": r["titre"], "artiste": r.get("artiste", ""),
                         "artistes": [i.strip() for i in r.get("ids_artistes", "").split(",") if i.strip()],
                         "etiquette": r.get("etiquette", ""), "date": r.get("date", ""), "youtube": r.get("lien_youtube", ""),
                         "spotify": "", "pochette": "",
                         "vues": nombre(r.get("vues")) or vues.get(vid(r.get("lien_youtube")))}
                        for r in t["Productions"] if r.get("titre")]
    # garde ce qui n'est pas (encore) dans le Sheet et les champs en plus (prestation…)
    anciennes = {vid(x.get("youtube")): x for x in d["anciennes_productions"]}
    for x in d["productions"]:
        for k, v in anciennes.get(vid(x["youtube"]), {}).items():
            x.setdefault(k, v)
    deja = {vid(x["youtube"]) for x in d["productions"]}
    d["productions"] += [x for k, x in anciennes.items() if k and k not in deja]
    d["concepts"] = [{"categorie": r.get("categorie", ""), "titre": r["titre"], "artiste": r.get("artiste", ""),
                      "youtube": r.get("lien_youtube", "")} for r in t["Concepts"] if r.get("titre")]
    anciens = {a["id"]: a for a in d["artistes"]}
    artistes = []
    for r in t["Artistes"]:
        if not r.get("id"):
            continue
        a = dict(anciens.get(r["id"], {}))  # garde projets, sorties ajoutées par le robot…
        for k in ["id", "nom", "statut", "photo", "bio", "youtube", "tiktok", "facebook", "instagram", "spotify"]:
            a[k] = r.get(k, "")
        if not a["statut"]:
            a.pop("statut")
        a["sorties"] = []
        artistes.append(a)
    par_id = {a["id"]: a for a in artistes}
    for r in t["Sorties artistes"]:
        a = par_id.get(r.get("id_artiste"))
        if a and r.get("titre"):
            s = {"titre": r["titre"], "youtube": r.get("lien_youtube", ""), "date": r.get("date", ""),
                 "vues": nombre(r.get("vues")) or vues.get(vid(r.get("lien_youtube")))}
            if r.get("projet"):
                s["projet"] = r["projet"]
            a["sorties"].append(s)
    # les sorties ajoutées automatiquement les nuits précédentes restent
    for i, ancien in anciens.items():
        if i in par_id:
            deja = {vid(s["youtube"]) for s in par_id[i]["sorties"]}
            par_id[i]["sorties"] += [s for s in ancien.get("sorties", []) if s.get("auto") and vid(s["youtube"]) not in deja]
    d["artistes"] = artistes
    credits = {x["service"]: x.get("credit", "") for x in d["services"]}
    d["services"] = [{"categorie": r.get("categorie", ""), "sous_categorie": r.get("sous_categorie", ""),
                      "service": r["service"], "description": r.get("description", ""), "prix": nombre(r.get("prix")),
                      "unite": r.get("unite", ""), "a_partir_de": r.get("a_partir_de", ""),
                      "pourcentage": r.get("pourcentage", ""), "credit": r.get("credit") or credits.get(r["service"], ""), "note": r.get("note", "")}
                     for r in t["Services"] if r.get("service")]
    for x in d["productions"] + d["concepts"] + d["beats"] + [x for a in d["artistes"] for x in a.get("sorties", [])]:
        for k, v in eng.get(vid(x.get("youtube") or x.get("extrait")), {}).items():
            x.setdefault(k, v) if x.get(k) is None else None
    log("✔ contenu relu depuis le Google Sheet")
    return t["Stats TikTok"]


# ---------------------------------------------------------------- 2-3. YouTube
def yt(chemin, **p):
    p["key"] = YT_KEY
    return get_json(f"https://www.googleapis.com/youtube/v3/{chemin}?" + urllib.parse.urlencode(p))


def chaine(url):
    """Retourne la ressource 'channel' d'une URL YouTube (@pseudo ou /channel/UC…)."""
    url = str(url or "")
    m = re.search(r"/channel/(UC[\w-]{22})", url)
    if m:
        r = yt("channels", part="statistics,contentDetails", id=m.group(1))
    else:
        m = re.search(r"/@([^/?#]+)", url)
        if not m:
            return None
        r = yt("channels", part="statistics,contentDetails", forHandle="@" + urllib.parse.unquote(m.group(1)))
    return (r.get("items") or [None])[0]


def chiffres_chaine(c):
    s = c["statistics"]
    return {"abonnes": None if s.get("hiddenSubscriberCount") else nombre(s.get("subscriberCount")),
            "vues": nombre(s.get("viewCount")), "videos": nombre(s.get("videoCount")), "maj": AUJ}


def duree_s(iso):
    m = re.fullmatch(r"P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    return sum(int(x or 0) * k for x, k in zip(m.groups(), (3600, 60, 1))) if m else 0


def videos(ids):
    """Détails (titre, date, vues, durée) de vidéos, par paquets de 50."""
    out, ids = {}, list(dict.fromkeys(i for i in ids if i))
    for k in range(0, len(ids), 50):
        for it in yt("videos", part="snippet,statistics,contentDetails", id=",".join(ids[k:k + 50])).get("items", []):
            out[it["id"]] = {"titre": it["snippet"]["title"], "date": it["snippet"]["publishedAt"][:10],
                             "vues": nombre(it["statistics"].get("viewCount")),
                             "likes": nombre(it["statistics"].get("likeCount")),
                             "commentaires": nombre(it["statistics"].get("commentCount")),
                             "duree": duree_s(it["contentDetails"].get("duration"))}
    return out


def derniers_uploads(c, n=50):
    pl = c["contentDetails"]["relatedPlaylists"]["uploads"]
    r = yt("playlistItems", part="contentDetails", playlistId=pl, maxResults=n)
    return [i["contentDetails"]["videoId"] for i in r.get("items", [])]


def est_un_beat(t):
    return bool(re.search(r"type ?beat|instru|\bbeat\b|prod\.? by", t, re.I))


def concept_de(t):
    if re.search(r"2 ?h(eures)?\b|chrono|session|studio", t, re.I):
        return "Sessions studio"
    if re.search(r"remix", t, re.I):
        return "Remix"
    if re.search(r"\bmix\b|mastering", t, re.I):
        return "Mix"
    return None


def nom_du_beat(t):
    m = re.search(r"[«\"“'‘]\s*([^»\"”'’]+?)\s*[»\"”'’]", t)
    if m:
        return m.group(1).strip().upper()
    morceaux = [p.strip() for p in re.split(r"\s[-|–]\s", t) if p.strip()]
    autres = [p for p in morceaux if not re.search(r"type ?beat|instru|free|prod", p, re.I)]
    return (autres[-1] if autres else t).upper()


def type_du_beat(t):
    m = re.search(r"(?:\[[^\]]*\]\s*)?(.+?)\s+type ?beat", t, re.I)
    return m.group(1).strip(" -|") if m else ""


def youtube(d, s, robot):
    if not YT_KEY:
        log("⚠ YouTube ignoré (pas de clé YT_API_KEY)")
        return
    site = d["site"]["reseaux"]
    chaines = {}
    for cle, url in [("lk_production", site["lk_production"].get("YouTube")), ("lk_beatz", site["lk_beatz"].get("YouTube"))]:
        c = chaine(url)
        if c:
            chaines[cle] = c
            s[cle]["youtube"] = chiffres_chaine(c)
    for a in d["artistes"]:
        c = chaine(a.get("youtube"))
        if c:
            chaines[a["id"]] = c
            s.setdefault("artistes", {}).setdefault(a["id"], {})["youtube"] = chiffres_chaine(c)
    log(f"✔ chiffres YouTube de {len(chaines)} chaînes")

    connus = {vid(x.get("youtube") or x.get("extrait")) for x in d["productions"] + d["beats"] + d["concepts"]}
    connus |= {vid(x["youtube"]) for a in d["artistes"] for x in a.get("sorties", [])}
    connus |= set(robot.get("ignorer", []))
    depuis = robot.get("depuis", AUJ)
    nouveaux = {cle: [v for v in derniers_uploads(c) if v not in connus] for cle, c in chaines.items()}
    infos = videos([v for l in nouveaux.values() for v in l])
    noms = {a["id"]: norm(a["nom"]) for a in d["artistes"]}
    ajouts = 0
    for cle, liste in nouveaux.items():
        for v in liste:
            i = infos.get(v)
            if not i or i["date"] < depuis or i["duree"] <= 61 or v in connus:  # pas les Shorts ni l'ancien
                continue
            connus.add(v)
            ajouts += 1
            if cle == "lk_beatz":
                if est_un_beat(i["titre"]):
                    d["beats"].insert(0, {"nom": nom_du_beat(i["titre"]), "type": type_du_beat(i["titre"]), "style": "",
                                          "bpm": "", "prix": 30000, "prix_exclusif": 80000, "extrait": lien(v),
                                          "disponible": "oui"})
                    log(f"＋ beat : {i['titre']}")
                elif concept_de(i["titre"]):
                    d["concepts"].insert(0, {"categorie": concept_de(i["titre"]), "titre": i["titre"],
                                             "artiste": "LK Beatz", "youtube": lien(v)})
                    log(f"＋ concept : {i['titre']}")
                else:
                    ajouts -= 1
                    log(f"· vidéo LK Beatz non classée (laissée de côté) : {i['titre']}")
            elif cle == "lk_production":
                ids = [a for a, n in noms.items() if n and f" {n} " in f" {norm(i['titre'])} "]
                d["productions"].insert(0, {"titre": i["titre"], "artiste": ", ".join(
                    a["nom"] for a in d["artistes"] if a["id"] in ids), "artistes": ids,
                    "etiquette": "Artiste du label" if ids else "", "date": i["date"], "youtube": lien(v),
                    "spotify": "", "pochette": "", "vues": i["vues"]})
                log(f"＋ production : {i['titre']}")
            else:
                a = next(a for a in d["artistes"] if a["id"] == cle)
                a.setdefault("sorties", []).insert(0, {"titre": i["titre"], "youtube": lien(v), "date": i["date"],
                                                       "vues": i["vues"], "auto": True})
                log(f"＋ sortie de {a['nom']} : {i['titre']}")
    log(f"✔ {ajouts} nouvelle(s) vidéo(s) ajoutée(s)")

    # vues, J'aime et commentaires de toutes les vidéos du site (beats compris)
    tout = d["productions"] + d["concepts"] + d["beats"] + [x for a in d["artistes"] for x in a.get("sorties", [])]
    lien_de = lambda x: x.get("youtube") or x.get("extrait")
    infos = videos([vid(lien_de(x)) for x in tout])
    for x in tout:
        i = infos.get(vid(lien_de(x)))
        if i:
            for k in ("vues", "likes", "commentaires"):
                if i[k] is not None:
                    x[k] = i[k]
    log(f"✔ vues, J'aime et commentaires mis à jour pour {len(infos)} vidéos")


# ---------------------------------------------------------------- 4. Facebook (module public)
def get_texte(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; lk-robot)", "Accept-Language": "en-US"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def comptes(d, reseau):
    """(clé dans stats.json, lien) de chaque compte renseigné pour ce réseau."""
    res = d["site"]["reseaux"]
    liste = [(c, res[c].get(reseau)) for c in ("lk_production", "lk_beatz")]
    liste += [(a["id"], a.get(reseau.lower())) for a in d["artistes"]]
    return [(c, l) for c, l in liste if l]


def cible_de(s, cle):
    return s[cle] if cle in s else s.setdefault("artistes", {}).setdefault(cle, {})


def abonnes_affiches(page):
    """« 164 followers », « 1,234 followers » ou « 2.1K followers » -> nombre."""
    texte = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", page)))
    m = re.search(r"(\d[\d.,]*)\s*([KM]?)\s+followers?\b", texte)
    if not m:
        return None
    n = float(m.group(1).replace(",", "").rstrip("."))
    return round(n * {"": 1, "K": 1_000, "M": 1_000_000}[m.group(2)])


def page_dans_chrome(url):
    """Certaines pages ne s'affichent qu'avec JavaScript : on les ouvre dans Chrome (présent sur GitHub)."""
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        return ""
    return subprocess.run([chrome, "--headless=new", "--no-sandbox", "--lang=en-US", "--virtual-time-budget=15000",
                           "--dump-dom", url], capture_output=True, text=True, timeout=60).stdout


def facebook(d, s):
    for cle, page in comptes(d, "Facebook"):
        url = "https://www.facebook.com/plugins/page.php?" + urllib.parse.urlencode(
            {"href": page, "width": 340, "height": 130, "locale": "en_US"})
        try:
            n = abonnes_affiches(get_texte(url)) or abonnes_affiches(page_dans_chrome(url))
            if not n:
                raise RuntimeError("nombre d'abonnés introuvable")
            cible_de(s, cle)["facebook"] = {"abonnes": n, "maj": AUJ}
            log(f"✔ Facebook {cle} : {n}")
        except Exception as e:  # noqa: BLE001  l'ancien chiffre reste affiché avec sa date
            log(f"⚠ Facebook {cle} inchangé ({e})")


# ---------------------------------------------------------------- 5. TikTok
def tiktok_sheet(lignes, d, s):
    if not lignes:
        return
    cles = {"lk production": "lk_production", "lk prod": "lk_production", "lk beatz": "lk_beatz"}
    cles.update({norm(a["nom"]): a["id"] for a in d["artistes"]})
    cles.update({norm(a["id"]): a["id"] for a in d["artistes"]})
    for r in sorted((r for r in lignes if r.get("compte")), key=lambda r: r.get("date", "")):
        cle = cles.get(norm(r["compte"]))
        if not cle:
            log(f"⚠ TikTok : compte inconnu « {r['compte']} »")
            continue
        cible = cible_de(s, cle)
        if (r.get("date") or AUJ) < ((cible.get("tiktok") or {}).get("maj") or ""):
            continue  # un chiffre plus récent est déjà affiché
        cible["tiktok"] = {"abonnes": nombre(r.get("abonnes")), "jaime": nombre(r.get("jaime")),
                           "videos": nombre(r.get("videos")), "maj": r.get("date") or AUJ}
    log("✔ chiffres TikTok du Google Sheet relus")


def tiktok(d, s, pause=20):
    """Abonnés et J'aime via le module public d'intégration. TikTok limite le rythme : on espace les demandes."""
    a_lire = comptes(d, "TikTok")
    for essai in range(2):
        rates = []
        for k, (cle, url) in enumerate(a_lire):
            if k or essai:
                time.sleep(pause * (1 + essai))
            try:
                m = re.search(r"/@([\w.-]+)", url)
                page = get_texte("https://www.tiktok.com/embed/@" + m.group(1))
                abonnes, jaime = (int(re.search(rf'"{c}":(\d+)', page).group(1)) for c in ("followerCount", "heartCount"))
            except Exception as e:  # noqa: BLE001  l'ancien chiffre reste affiché avec sa date
                rates.append((cle, url))
                if essai:
                    log(f"⚠ TikTok {cle} inchangé ({e})")
                continue
            t = cible_de(s, cle).get("tiktok") or {}
            # le module ne donne pas le nombre de vidéos : on garde l'ancien avec sa propre date
            cible_de(s, cle)["tiktok"] = {"abonnes": abonnes, "jaime": jaime, "videos": t.get("videos"),
                                          "videos_maj": t.get("videos_maj") or t.get("maj"), "maj": AUJ}
            log(f"✔ TikTok {cle} : {abonnes}")
        a_lire = rates


def main():
    d = {n: lire(n) for n in ["site", "artistes", "beats", "productions", "concepts", "services"]}
    s = lire("stats")
    robot = lire("robot")
    sheet_id = os.environ.get("SHEET_ID", "").strip() or robot.get("sheet_id", "")
    lignes_tiktok = depuis_sheet(sheet_id, d) if sheet_id else None
    # vidéos retirées du site à la demande de LK PRODUCTION
    ign = set(robot.get("ignorer", []))
    for n in ("productions", "concepts", "beats"):
        d[n] = [x for x in d[n] if vid(x.get("youtube") or x.get("extrait")) not in ign]
    for etape in (lambda: youtube(d, s, robot), lambda: facebook(d, s),
                  lambda: tiktok_sheet(lignes_tiktok, d, s), lambda: tiktok(d, s)):
        try:
            etape()
        except Exception as e:  # noqa: BLE001  une étape en panne n'empêche pas les autres
            log(f"✖ erreur : {e}")
    for n in ["artistes", "beats", "productions", "concepts", "services"]:
        ecrire(n, d[n])
    ecrire("stats", s)
    robot["dernier_passage"] = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    robot["journal"] = journal[-40:]
    (DATA / "robot.json").write_text(json.dumps(robot, ensure_ascii=False, indent=1) + "\n", "utf-8")


if __name__ == "__main__":
    sys.exit(main())
