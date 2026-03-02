import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
} from "adhan";

/**
 * Muslim Companion — upgraded
 * ✅ Islamic theme + mobile-first
 * ✅ Real prayer times (adhan lib) + next prayer countdown
 * ✅ Real Qibla compass (bearing + DeviceOrientation on phones)
 * ✅ Quran tracker (localStorage)
 * ✅ Real AI chat (calls your backend http://localhost:8787/api/chat)
 */

const LS_KEY = "muslim-companion:v3";

type SalahKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
const SALAH: Array<{ key: SalahKey; label: string }> = [
  { key: "fajr", label: "Fajr" },
  { key: "dhuhr", label: "Dhuhr" },
  { key: "asr", label: "Asr" },
  { key: "maghrib", label: "Maghrib" },
  { key: "isha", label: "Isha" },
];

type Dua = { id: string; title: string; ar: string; en: string; tr: string };
const DUAS: Dua[] = [
  {
    id: "bismillah-protection",
    title: "Morning protection",
    ar: "بِسْمِ اللهِ الَّذِي لا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الأَرْضِ وَلا فِي السَّمَاءِ وَهُوَ السَّمِيعُ العَلِيمُ",
    en: "In the name of Allah with whose name nothing can harm on earth nor in the heavens; He is the All-Hearing, All-Knowing.",
    tr: "Bismillāhi alladhī lā yaḍurru maʿa ismihi shay’un fīl-arḍi wa lā fīs-samā’ wa huwa as-samīʿu al-ʿalīm.",
  },
  {
    id: "hasbunallah",
    title: "When stressed",
    ar: "حَسْبُنَا اللهُ وَنِعْمَ الْوَكِيلُ",
    en: "Allah is sufficient for us, and He is the best Disposer of affairs.",
    tr: "Ḥasbunallāhu wa niʿmal-wakīl.",
  },
  {
    id: "rabbi-zidni-ilma",
    title: "Seeking knowledge",
    ar: "رَبِّ زِدْنِي عِلْمًا",
    en: "My Lord, increase me in knowledge.",
    tr: "Rabbi zidnī ʿilmā.",
  },
  {
    id: "astaghfirullah",
    title: "For forgiveness",
    ar: "أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ",
    en: "I seek Allah’s forgiveness and repent to Him.",
    tr: "Astaghfirullāha wa atūbu ilayh.",
  },
  {
    id: "after-wudu",
    title: "After wudu",
    ar: "أَشْهَدُ أَنْ لا إِلٰهَ إِلَّا اللهُ وَحْدَهُ لا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    en: "I bear witness there is no god except Allah alone with no partner, and Muhammad is His servant and Messenger.",
    tr: "Ash-hadu an lā ilāha illallāh waḥdahu lā sharīka lah, wa ash-hadu anna Muḥammadan ʿabduhū wa rasūluh.",
  },
];

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
function pct(n: number, d: number) {
  if (!d) return 0;
  return Math.round((n / d) * 100);
}
function msToClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
}
function formatHijri(date = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat("en-TN-u-ca-islamic", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return fmt.format(date);
  } catch {
    return "Hijri date not supported";
  }
}
function loadState(): any | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function saveState(state: any) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {}
}

function degToRad(d: number) {
  return (d * Math.PI) / 180;
}
function radToDeg(r: number) {
  return (r * 180) / Math.PI;
}
function qiblaBearing(lat: number, lon: number) {
  // Kaaba
  const kaabaLat = 21.4225;
  const kaabaLon = 39.8262;

  const φ1 = degToRad(lat);
  const φ2 = degToRad(kaabaLat);
  const Δλ = degToRad(kaabaLon - lon);

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  const θ = Math.atan2(y, x);
  return (radToDeg(θ) + 360) % 360;
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200/40 bg-emerald-900/40 px-2 py-0.5 text-xs font-medium text-emerald-50">
      {children}
    </span>
  );
}
function ProgressBar({ value }: { value: number }) {
  const v = clamp(value, 0, 100);
  return (
    <div className="w-full rounded-full bg-emerald-950/50 h-2 overflow-hidden border border-emerald-400/10">
      <div className="h-2 bg-emerald-400" style={{ width: `${v}%` }} />
    </div>
  );
}
function Card({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white/5 backdrop-blur border border-emerald-200/10 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-lg font-semibold leading-tight text-emerald-50">
            {title}
          </h2>
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      {children}
    </div>
  );
}
function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "px-3 py-2 rounded-xl text-sm font-medium transition border " +
        (active
          ? "bg-emerald-400 text-emerald-950 border-emerald-300"
          : "bg-white/5 text-emerald-50 border-emerald-200/10 hover:border-emerald-200/25")
      }
      type="button"
    >
      {children}
    </button>
  );
}

export default function App() {
  const defaultState = useMemo(() => {
    const t = todayISO();
    return {
      tab: "home" as
        | "home"
        | "salat"
        | "times"
        | "qibla"
        | "quran"
        | "dua"
        | "tasbih"
        | "chat"
        | "settings",
      salat: {
        byDate: {
          [t]: {
            fajr: false,
            dhuhr: false,
            asr: false,
            maghrib: false,
            isha: false,
          } as Record<SalahKey, boolean>,
        },
      },
      location: {
        lat: null as number | null,
        lon: null as number | null,
        status: "idle" as "idle" | "loading" | "ready" | "error",
        error: "",
      },
      prayerCalc: {
        method: "MWL" as "MWL" | "ISNA" | "EGYPT" | "MAKKAH",
        madhab: "Shafi" as "Shafi" | "Hanafi",
      },
      quran: {
        totalPages: 604,
        pagesRead: 0,
      },
      duas: {
        seed: 12345,
        favorites: {} as Record<string, boolean>,
      },
      tasbih: {
        count: 0,
        target: 100,
      },
      chat: {
        messages: [
          {
            role: "assistant",
            text: "Assalamu alaikum 🙂\n\nAsk me anything. (AI chat uses your backend when enabled.)",
            ts: Date.now(),
          },
        ] as Array<{ role: "user" | "assistant"; text: string; ts: number }>,
      },
      settings: { name: "" },
    };
  }, []);

  const [state, setState] = useState<any>(() => loadState() ?? defaultState);

  useEffect(() => saveState(state), [state]);

  const tISO = todayISO();
  const hijri = useMemo(() => formatHijri(new Date()), [tISO]);

  // Ensure today's data exists
  useEffect(() => {
    setState((s: any) => {
      const next = { ...s };
      if (!next.salat.byDate[tISO]) {
        next.salat = {
          ...next.salat,
          byDate: {
            ...next.salat.byDate,
            [tISO]: {
              fajr: false,
              dhuhr: false,
              asr: false,
              maghrib: false,
              isha: false,
            },
          },
        };
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Location ---
  function requestLocation() {
    if (!navigator.geolocation) {
      setState((s: any) => ({
        ...s,
        location: { ...s.location, status: "error", error: "Geolocation not supported" },
      }));
      return;
    }
    setState((s: any) => ({
      ...s,
      location: { ...s.location, status: "loading", error: "" },
    }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState((s: any) => ({
          ...s,
          location: {
            ...s.location,
            status: "ready",
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            error: "",
          },
        }));
      },
      (err) => {
        setState((s: any) => ({
          ...s,
          location: { ...s.location, status: "error", error: err.message || "Location denied" },
        }));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // --- Prayer Times (REAL) ---
  const prayerTimes = useMemo(() => {
    const { lat, lon } = state.location;
    if (typeof lat !== "number" || typeof lon !== "number") return null;

    const coords = new Coordinates(lat, lon);

    let params;
    switch (state.prayerCalc.method) {
      case "ISNA":
        params = CalculationMethod.NorthAmerica();
        break;
      case "EGYPT":
        params = CalculationMethod.Egyptian();
        break;
      case "MAKKAH":
        params = CalculationMethod.UmmAlQura();
        break;
      case "MWL":
      default:
        params = CalculationMethod.MuslimWorldLeague();
        break;
    }

    params.madhab = state.prayerCalc.madhab === "Hanafi" ? Madhab.Hanafi : Madhab.Shafi;

    return new PrayerTimes(coords, new Date(), params);
  }, [state.location, state.prayerCalc]);

  const prayerMap = useMemo(() => {
    if (!prayerTimes) return null;
    return {
      fajr: prayerTimes.fajr,
      dhuhr: prayerTimes.dhuhr,
      asr: prayerTimes.asr,
      maghrib: prayerTimes.maghrib,
      isha: prayerTimes.isha,
    } as Record<SalahKey, Date>;
  }, [prayerTimes]);

  const nextPrayer = useMemo(() => {
    if (!prayerMap) return null;
    const now = new Date();
    const ordered: Array<{ key: SalahKey; label: string; at: Date }> = SALAH.map((s) => ({
      key: s.key,
      label: s.label,
      at: prayerMap[s.key],
    }));
    const upcoming = ordered.find((x) => x.at.getTime() > now.getTime());
    if (upcoming) return upcoming;

    // If all passed, next is tomorrow fajr (recompute with tomorrow)
    return { key: "fajr" as SalahKey, label: "Fajr", at: new Date(now.getTime() + 8 * 60 * 60 * 1000) };
  }, [prayerMap]);

  const [countdown, setCountdown] = useState("00:00:00");
  useEffect(() => {
    const id = setInterval(() => {
      if (!nextPrayer) return setCountdown("00:00:00");
      const ms = nextPrayer.at.getTime() - Date.now();
      setCountdown(msToClock(ms));
    }, 500);
    return () => clearInterval(id);
  }, [nextPrayer]);

  function fmtTime(d: Date) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  // --- Salat tracker ---
  const todaysSalat: Record<SalahKey, boolean> =
    state.salat.byDate[tISO] || { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };

  const completedCount = SALAH.reduce((acc, s) => acc + (todaysSalat[s.key] ? 1 : 0), 0);
  const salatPct = pct(completedCount, SALAH.length);

  function toggleSalat(key: SalahKey) {
    setState((s: any) => {
      const cur: Record<SalahKey, boolean> =
        s.salat.byDate[tISO] || { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
      const nextDay = { ...cur, [key]: !cur[key] };
      return {
        ...s,
        salat: { ...s.salat, byDate: { ...s.salat.byDate, [tISO]: nextDay } },
      };
    });
  }

  // --- Dua ---
  const duaIndex = useMemo(() => {
    const dayNum = Math.floor(new Date(tISO + "T00:00:00").getTime() / (1000 * 60 * 60 * 24));
    return (dayNum + (state.duas?.seed ?? 0)) % DUAS.length;
  }, [state.duas?.seed, tISO]);

  const dua = DUAS[duaIndex];
  const isFav = !!state.duas.favorites?.[dua.id];

  function toggleFav(duaId: string) {
    setState((s: any) => ({
      ...s,
      duas: { ...s.duas, favorites: { ...s.duas.favorites, [duaId]: !s.duas.favorites?.[duaId] } },
    }));
  }

  // --- Tasbih ---
  const tasbihPct = pct(state.tasbih.count, state.tasbih.target || 1);
  function incTasbih() {
    setState((s: any) => ({ ...s, tasbih: { ...s.tasbih, count: s.tasbih.count + 1 } }));
  }
  function resetTasbih() {
    setState((s: any) => ({ ...s, tasbih: { ...s.tasbih, count: 0 } }));
  }

  // --- Quran tracker ---
  const qTotal = Number(state.quran.totalPages) || 604;
  const pagesRead = clamp(Number(state.quran.pagesRead) || 0, 0, qTotal);
  const qPct = pct(pagesRead, qTotal);
  function addPagesRead(delta: number) {
    setState((s: any) => ({
      ...s,
      quran: { ...s.quran, pagesRead: clamp((Number(s.quran.pagesRead) || 0) + delta, 0, qTotal) },
    }));
  }

  // --- Qibla Compass ---
  const qibla = useMemo(() => {
    const { lat, lon } = state.location;
    if (typeof lat === "number" && typeof lon === "number") return qiblaBearing(lat, lon);
    return null;
  }, [state.location]);

  const [heading, setHeading] = useState<number | null>(null);

  async function enableCompass() {
    // iOS needs permission
    // @ts-ignore
    if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) {
      try {
        // @ts-ignore
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") return;
      } catch {
        return;
      }
    }

    window.addEventListener(
      "deviceorientation",
      (e: any) => {
        // iOS: webkitCompassHeading is best (0 = north)
        if (typeof e.webkitCompassHeading === "number") {
          setHeading(e.webkitCompassHeading);
          return;
        }
        // Android: alpha is compass-like but can vary
        if (typeof e.alpha === "number") {
          setHeading(360 - e.alpha);
        }
      },
      true
    );
  }

  const needleRotation = useMemo(() => {
    if (qibla == null) return 0;
    if (heading == null) return qibla; // fallback: just show bearing
    // Rotate needle relative to phone heading
    return (qibla - heading + 360) % 360;
  }, [qibla, heading]);

  // --- AI Chat (REAL via backend) ---
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.chat.messages.length]);

  async function sendChat() {
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    setState((s: any) => ({
      ...s,
      chat: { ...s.chat, messages: [...s.chat.messages, { role: "user", text, ts: Date.now() }] },
    }));
    setChatInput("");
    setChatLoading(true);

    try {
      const r = await fetch("http://localhost:8787/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await r.json();
      const reply = data?.reply || "No reply.";
      setState((s: any) => ({
        ...s,
        chat: { ...s.chat, messages: [...s.chat.messages, { role: "assistant", text: reply, ts: Date.now() }] },
      }));
    } catch {
      setState((s: any) => ({
        ...s,
        chat: {
          ...s.chat,
          messages: [
            ...s.chat.messages,
            { role: "assistant", text: "AI server not running. Start: node server.mjs", ts: Date.now() },
          ],
        },
      }));
    } finally {
      setChatLoading(false);
    }
  }

  function setTab(tab: any) {
    setState((s: any) => ({ ...s, tab }));
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-950 via-emerald-950 to-black text-emerald-50">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <header className="flex flex-col gap-2 mb-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="text-2xl">🕌</div>
                <h1 className="text-2xl font-bold">Muslim Companion</h1>
              </div>
              <p className="text-sm text-emerald-100/80">
                Prayer Times • Qibla • Qur’an • Duʿāʾ • Tasbih • AI Chat
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge>{tISO}</Badge>
                <Badge>{hijri}</Badge>
                {prayerMap ? <Badge>Next: {nextPrayer?.label}</Badge> : <Badge>Enable location for times</Badge>}
                {prayerMap ? <Badge>In: {countdown}</Badge> : null}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                className="px-3 py-2 rounded-xl border border-emerald-200/15 bg-white/5 hover:border-emerald-200/30 text-sm"
                onClick={requestLocation}
                type="button"
              >
                Use my location
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-2">
            <TabButton active={state.tab === "home"} onClick={() => setTab("home")}>
              Home
            </TabButton>
            <TabButton active={state.tab === "times"} onClick={() => setTab("times")}>
              Prayer Times
            </TabButton>
            <TabButton active={state.tab === "qibla"} onClick={() => setTab("qibla")}>
              Qibla
            </TabButton>
            <TabButton active={state.tab === "salat"} onClick={() => setTab("salat")}>
              Salat
            </TabButton>
            <TabButton active={state.tab === "quran"} onClick={() => setTab("quran")}>
              Qur’an
            </TabButton>
            <TabButton active={state.tab === "dua"} onClick={() => setTab("dua")}>
              Duʿāʾ
            </TabButton>
            <TabButton active={state.tab === "tasbih"} onClick={() => setTab("tasbih")}>
              Tasbih
            </TabButton>
            <TabButton active={state.tab === "chat"} onClick={() => setTab("chat")}>
              AI Chat
            </TabButton>
            <TabButton active={state.tab === "settings"} onClick={() => setTab("settings")}>
              Settings
            </TabButton>
          </div>

          {state.location.status === "error" ? (
            <div className="text-sm text-red-300">{state.location.error}</div>
          ) : null}
        </header>

        {state.tab === "home" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Today at a glance" right={<Badge>{completedCount}/5</Badge>}>
              <div className="space-y-3">
                <div>
                  <div className="text-sm text-emerald-100/80 mb-2">Salat completion</div>
                  <ProgressBar value={salatPct} />
                </div>

                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">
                  <div className="text-sm font-medium">Daily Duʿāʾ</div>
                  <div className="mt-2 text-right text-lg leading-relaxed font-semibold" dir="rtl">
                    {dua.ar}
                  </div>
                  <div className="mt-2 text-sm text-emerald-100/90">{dua.en}</div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      className={
                        "px-3 py-2 rounded-xl border text-sm " +
                        (isFav
                          ? "bg-emerald-400 text-emerald-950 border-emerald-300"
                          : "bg-white/5 border-emerald-200/10 hover:border-emerald-200/25")
                      }
                      onClick={() => toggleFav(dua.id)}
                      type="button"
                    >
                      {isFav ? "Saved ♥" : "Save"}
                    </button>
                    <button
                      className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm"
                      onClick={() => setTab("dua")}
                      type="button"
                    >
                      Open Duʿāʾ
                    </button>
                  </div>
                </div>
              </div>
            </Card>

            <Card title="Qur’an progress" right={<Badge>{qPct}%</Badge>}>
              <div className="space-y-3">
                <ProgressBar value={qPct} />
                <div className="flex flex-wrap gap-2 text-sm">
                  <Badge>
                    {pagesRead} / {qTotal} pages
                  </Badge>
                  <Badge>{qTotal - pagesRead} left</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm"
                    onClick={() => addPagesRead(1)}
                    type="button"
                  >
                    +1 page
                  </button>
                  <button
                    className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm"
                    onClick={() => addPagesRead(5)}
                    type="button"
                  >
                    +5 pages
                  </button>
                  <button
                    className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm"
                    onClick={() => addPagesRead(-1)}
                    type="button"
                  >
                    -1 page
                  </button>
                </div>
              </div>
            </Card>
          </div>
        )}

        {state.tab === "times" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Prayer Times (real)" right={prayerMap ? <Badge>Countdown: {countdown}</Badge> : <Badge>Need location</Badge>}>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm">
                    <span className="block text-emerald-100/80 mb-1">Method</span>
                    <select
                      value={state.prayerCalc.method}
                      onChange={(e) =>
                        setState((s: any) => ({ ...s, prayerCalc: { ...s.prayerCalc, method: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-emerald-200/10 px-3 py-2 bg-white/5"
                    >
                      <option value="MWL">MWL</option>
                      <option value="ISNA">ISNA</option>
                      <option value="EGYPT">Egyptian</option>
                      <option value="MAKKAH">Umm al-Qura</option>
                    </select>
                  </label>

                  <label className="text-sm">
                    <span className="block text-emerald-100/80 mb-1">Madhab</span>
                    <select
                      value={state.prayerCalc.madhab}
                      onChange={(e) =>
                        setState((s: any) => ({ ...s, prayerCalc: { ...s.prayerCalc, madhab: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-emerald-200/10 px-3 py-2 bg-white/5"
                    >
                      <option value="Shafi">Shafi</option>
                      <option value="Hanafi">Hanafi</option>
                    </select>
                  </label>
                </div>

                {!prayerMap ? (
                  <div className="text-sm text-emerald-100/80">
                    Tap <b>Use my location</b> to load prayer times.
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {SALAH.map((s) => (
                      <div key={s.key} className="flex items-center justify-between rounded-xl border border-emerald-200/10 bg-black/20 px-3 py-3">
                        <div className="font-medium">{s.label}</div>
                        <div className="text-sm text-emerald-100/90">{fmtTime(prayerMap[s.key])}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card title="Location status" right={<Badge>{state.location.status}</Badge>}>
              <div className="space-y-2 text-sm text-emerald-100/90">
                <div>Lat: <span className="font-medium text-emerald-50">{state.location.lat ?? "—"}</span></div>
                <div>Lon: <span className="font-medium text-emerald-50">{state.location.lon ?? "—"}</span></div>
                <div className="text-xs text-emerald-100/70">All data stays on your device (localStorage).</div>
              </div>
            </Card>
          </div>
        )}

        {state.tab === "qibla" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Qibla Compass" right={qibla != null ? <Badge>{Math.round(qibla)}°</Badge> : <Badge>Need location</Badge>}>
              <div className="space-y-3">
                <p className="text-sm text-emerald-100/80">
                  Best on your phone. Enable location first, then enable compass.
                </p>

                <div className="flex gap-2 flex-wrap">
                  <button
                    className="px-4 py-2 rounded-xl bg-emerald-400 text-emerald-950 text-sm font-medium"
                    onClick={requestLocation}
                    type="button"
                  >
                    Use my location
                  </button>
                  <button
                    className="px-4 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm"
                    onClick={enableCompass}
                    type="button"
                  >
                    Enable compass
                  </button>
                </div>

                {qibla != null && (
                  <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-4">
                    <div className="text-sm text-emerald-100/80">Point your phone until the needle is up</div>

                    <div className="mt-4 flex items-center justify-center">
                      <div className="relative w-52 h-52 rounded-full border border-emerald-200/20 bg-black/30 flex items-center justify-center">
                        <div className="absolute top-3 text-xs text-emerald-100/80">N</div>

                        <div
                          className="absolute w-1 h-24 bg-emerald-400 rounded-full origin-bottom"
                          style={{ transform: `rotate(${needleRotation}deg)` }}
                        />
                        <div className="absolute bottom-3 text-xs text-emerald-100/70">🕋</div>
                      </div>
                    </div>

                    <div className="mt-3 text-xs text-emerald-100/70">
                      Heading: {heading == null ? "—" : `${Math.round(heading)}°`} • Needle: {Math.round(needleRotation)}°
                    </div>
                  </div>
                )}
              </div>
            </Card>

            <Card title="Tip">
              <div className="text-sm text-emerald-100/90 space-y-2">
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">
                  If compass looks weird on desktop: that’s normal. Use a phone.
                </div>
              </div>
            </Card>
          </div>
        )}

        {state.tab === "salat" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Today’s Salat" right={<Badge>{completedCount}/5</Badge>}>
              <div className="space-y-3">
                <ProgressBar value={salatPct} />
                <div className="grid gap-2">
                  {SALAH.map((s) => (
                    <button
                      key={s.key}
                      onClick={() => toggleSalat(s.key)}
                      className={
                        "flex items-center justify-between rounded-xl border px-3 py-3 text-left transition " +
                        (todaysSalat[s.key]
                          ? "bg-emerald-400 text-emerald-950 border-emerald-300"
                          : "bg-white/5 text-emerald-50 border-emerald-200/10 hover:border-emerald-200/25")
                      }
                      type="button"
                    >
                      <span className="font-medium">{s.label}</span>
                      <span className="text-sm opacity-90">{todaysSalat[s.key] ? "Done ✅" : "Not yet"}</span>
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            <Card title="Quick tip">
              <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3 text-sm text-emerald-100/90">
                The “win” is consistency. Miss one? Don’t quit—just come back.
              </div>
            </Card>
          </div>
        )}

        {state.tab === "quran" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Qur’an Reading Tracker" right={<Badge>{qPct}%</Badge>}>
              <div className="space-y-3">
                <ProgressBar value={qPct} />
                <div className="text-sm text-emerald-100/90">
                  {pagesRead} / {qTotal} pages
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm" onClick={() => addPagesRead(1)} type="button">
                    +1
                  </button>
                  <button className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm" onClick={() => addPagesRead(5)} type="button">
                    +5
                  </button>
                  <button className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm" onClick={() => addPagesRead(-1)} type="button">
                    -1
                  </button>
                </div>
              </div>
            </Card>

            <Card title="Goal idea">
              <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3 text-sm text-emerald-100/90">
                Try “2 pages/day” minimum. It’s small but powerful.
              </div>
            </Card>
          </div>
        )}

        {state.tab === "dua" && (
          <div className="grid gap-4">
            <Card title="Daily Duʿāʾ" right={<Badge>{isFav ? "Saved ♥" : "Not saved"}</Badge>}>
              <div className="space-y-3">
                <div className="text-sm text-emerald-100/80">{dua.title}</div>
                <div className="text-2xl leading-relaxed text-right font-semibold" dir="rtl">
                  {dua.ar}
                </div>
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">
                  <div className="text-sm font-medium mb-1">Meaning</div>
                  <div className="text-sm text-emerald-100/90">{dua.en}</div>
                </div>
                <details className="rounded-2xl border border-emerald-200/10 bg-white/5 p-3">
                  <summary className="cursor-pointer text-sm font-medium">Transliteration</summary>
                  <div className="mt-2 text-sm text-emerald-100/90">{dua.tr}</div>
                </details>
                <button
                  className={
                    "px-4 py-2 rounded-xl border text-sm font-medium " +
                    (isFav
                      ? "bg-emerald-400 text-emerald-950 border-emerald-300"
                      : "bg-white/5 border-emerald-200/10 hover:border-emerald-200/25")
                  }
                  onClick={() => toggleFav(dua.id)}
                  type="button"
                >
                  {isFav ? "Saved" : "Save"}
                </button>
              </div>
            </Card>
          </div>
        )}

        {state.tab === "tasbih" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Tasbih" right={<Badge>{tasbihPct}%</Badge>}>
              <div className="space-y-3">
                <ProgressBar value={tasbihPct} />
                <div className="text-5xl font-bold">{state.tasbih.count}</div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm">
                    <span className="block text-emerald-100/80 mb-1">Target</span>
                    <input
                      type="number"
                      min={1}
                      value={state.tasbih.target}
                      onChange={(e) =>
                        setState((s: any) => ({
                          ...s,
                          tasbih: { ...s.tasbih, target: Number(e.target.value || 1) },
                        }))
                      }
                      className="w-full rounded-xl border border-emerald-200/10 px-3 py-2 bg-white/5"
                    />
                  </label>
                  <div className="flex items-end gap-2">
                    <button className="px-4 py-2 rounded-xl bg-emerald-400 text-emerald-950 text-sm font-medium w-full" onClick={incTasbih} type="button">
                      +1
                    </button>
                  </div>
                </div>
                <button className="px-3 py-2 rounded-xl border border-emerald-200/10 bg-white/5 hover:border-emerald-200/25 text-sm" onClick={resetTasbih} type="button">
                  Reset
                </button>
              </div>
            </Card>

            <Card title="Dhikr ideas">
              <div className="space-y-2 text-sm text-emerald-100/90">
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">SubḥānAllāh</div>
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">Alḥamdulillāh</div>
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">Allāhu Akbar</div>
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">Astaghfirullāh</div>
              </div>
            </Card>
          </div>
        )}

        {state.tab === "chat" && (
          <div className="grid gap-4">
            <Card title="AI Chat (real)" right={<Badge>{chatLoading ? "Thinking…" : "Online"}</Badge>}>
              <div className="text-xs text-emerald-100/70 mb-3">
                This calls your backend at <b>http://localhost:8787/api/chat</b>. Keep your API key on the server only.
              </div>

              <div className="h-[420px] overflow-auto rounded-2xl border border-emerald-200/10 bg-black/20 p-3">
                <div className="space-y-3">
                  {state.chat.messages.map((m: any, i: number) => (
                    <div
                      key={i}
                      className={
                        "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap border " +
                        (m.role === "user"
                          ? "ml-auto bg-emerald-400 text-emerald-950 border-emerald-300"
                          : "mr-auto bg-white/5 border-emerald-200/10 text-emerald-50")
                      }
                    >
                      {m.text}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendChat();
                  }}
                  placeholder="Ask about wudu, salah, Ramadan…"
                  className="flex-1 rounded-xl border border-emerald-200/10 bg-white/5 px-3 py-2 text-sm"
                />
                <button
                  onClick={sendChat}
                  className="px-4 py-2 rounded-xl bg-emerald-400 text-emerald-950 text-sm font-medium"
                  type="button"
                >
                  Send
                </button>
              </div>

              <div className="mt-3 text-xs text-emerald-100/70">
                Reminder: For serious rulings, consult a qualified scholar.
              </div>
            </Card>
          </div>
        )}

        {state.tab === "settings" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Profile">
              <label className="text-sm">
                <span className="block text-emerald-100/80 mb-1">Name (optional)</span>
                <input
                  value={state.settings.name}
                  onChange={(e) =>
                    setState((s: any) => ({
                      ...s,
                      settings: { ...s.settings, name: e.target.value },
                    }))
                  }
                  placeholder="e.g., Yahya"
                  className="w-full rounded-xl border border-emerald-200/10 px-3 py-2 bg-white/5"
                />
              </label>
              <div className="mt-3 text-sm text-emerald-100/90">
                {state.settings.name ? `Assalamu alaikum, ${state.settings.name} 🙂` : "Assalamu alaikum 🙂"}
              </div>
            </Card>

            <Card title="Monetize (starter)">
              <div className="space-y-2 text-sm text-emerald-100/90">
                <div className="rounded-2xl border border-emerald-200/10 bg-black/20 p-3">
                  Premium ideas:
                  <ul className="list-disc pl-5 mt-2 space-y-1">
                    <li>Prayer notifications + widgets (PWA / mobile app)</li>
                    <li>Qur’an plan by Juz/Surah + streaks</li>
                    <li>AI “study mode” for learning (with citations)</li>
                    <li>Theme packs + cloud sync</li>
                  </ul>
                </div>
              </div>
            </Card>
          </div>
        )}

        <footer className="mt-8 text-xs text-emerald-100/60">
          Built as a clean mobile-first starter. Next: deploy + payments + accounts.
        </footer>
      </div>
    </div>
  );
}