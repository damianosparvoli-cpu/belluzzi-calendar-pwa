"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import FullCalendar from "@fullcalendar/react";
import themePlugin from "@fullcalendar/react/themes/monarch";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import listPlugin from "@fullcalendar/react/list";
import itLocale from "@fullcalendar/react/locales/it";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/purple.css";

type Evento = { id: string; title: string; start: string; dettagli: string };
type Bozza = { id: string; titolo: string; data: string; ora: string; dettagli: string; altreDate: string[] };

const CHIAVE = "belluzzi-eventi";
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const BOZZA_VUOTA: Bozza = { id: "", titolo: "", data: "", ora: "", dettagli: "", altreDate: [] };

/* ---------- Lettura dei file ---------- */

async function leggiFile(file: File): Promise<string> {
  const nome = file.name.toLowerCase();

  if (nome.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    let testo = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const contenuto = await (await pdf.getPage(n)).getTextContent();
      testo += contenuto.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("") + "\n";
    }
    return testo;
  }

  if (nome.endsWith(".docx")) {
    const mammoth = (await import("mammoth")).default;
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  }

  if (/\.(png|jpe?g)$/.test(nome)) {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("ita");
    const { data } = await worker.recognize(file);
    await worker.terminate();
    return data.text;
  }

  throw new Error("Formato non supportato. Usa PDF, DOCX, PNG o JPG.");
}

/* ---------- Analisi del testo con Regex ---------- */

function formatta(giorno: number, mese: number, anno: number): string | null {
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  if (d.getUTCDate() !== giorno || d.getUTCMonth() !== mese - 1) return null;
  return d.toISOString().slice(0, 10);
}

function trovaDate(testo: string): string[] {
  const trovate: (string | null)[] = [];
  for (const m of testo.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g)) {
    trovate.push(formatta(+m[1], +m[2], +m[3]));
  }
  const conMese = new RegExp(`\\b(\\d{1,2})[°º]?\\s+(${MESI.join("|")})\\s+(\\d{4})\\b`, "gi");
  for (const m of testo.matchAll(conMese)) {
    trovate.push(formatta(+m[1], MESI.indexOf(m[2].toLowerCase()) + 1, +m[3]));
  }
  // La data più avanti nel tempo è di solito quella dell'impegno
  return [...new Set(trovate.filter((d): d is string => d !== null))].sort().reverse();
}

function analizza(testo: string, nomeFile: string): Bozza {
  const date = trovaDate(testo);
  const ora = testo.match(/\b(?:ore|alle|dalle|h\.?)\s*([01]?\d|2[0-3])(?:[:.,]([0-5]\d))?\b/i);
  const oggetto = testo.match(/oggetto\s*:?\s*(.+)/i);
  const numero = testo.match(/circolare\s*(?:n\.?\s*[°º]?|numero)?\s*(\d+)/i);
  const destinatari =
    testo.match(/destinatari\s*:\s*(.+)/i)?.[1] ??
    testo.match(/^[ \t]*((?:ai|agli|alle|a tutti)\s+(?!ore\b).+)$/im)?.[1];

  return {
    id: "",
    titolo: oggetto?.[1].trim() ?? nomeFile,
    data: date[0] ?? "",
    ora: ora ? `${ora[1].padStart(2, "0")}:${ora[2] ?? "00"}` : "",
    dettagli: [numero && `Circolare n. ${numero[1]}`, destinatari && `Destinatari: ${destinatari.trim()}`]
      .filter(Boolean)
      .join(". "),
    altreDate: date,
  };
}

/* ---------- Pagina ---------- */

export default function Home() {
  const [eventi, setEventi] = useState<Evento[]>([]);
  const [bozza, setBozza] = useState<Bozza | null>(null);
  const [testoEmail, setTestoEmail] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [occupato, setOccupato] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    setPronto(true);
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEventi(JSON.parse(localStorage.getItem(CHIAVE) ?? "[]"));
    } catch {
      setMessaggio("Non riesco a leggere gli eventi salvati.");
    }
  }, []);

  function salva(nuovi: Evento[]) {
    setEventi(nuovi);
    localStorage.setItem(CHIAVE, JSON.stringify(nuovi));
  }

  async function caricaFile(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setOccupato(true);
    setMessaggio("Lettura del documento in corso…");
    try {
      const testo = await leggiFile(file);
      if (!testo.trim()) {
        setMessaggio("Nessun testo trovato. Se è una scansione, caricala come immagine PNG o JPG.");
      } else {
        setBozza(analizza(testo, file.name));
        setMessaggio("Controlla i dati trovati e conferma.");
      }
    } catch (errore) {
      console.error(errore);
      setMessaggio("Non riesco a leggere il file. Usa PDF, DOCX, PNG o JPG.");
    }
    setOccupato(false);
    input.value = "";
  }

  function conferma() {
    if (!bozza) return;
    if (!bozza.titolo || !bozza.data) {
      setMessaggio("Inserisci almeno titolo e data.");
      return;
    }
    const evento: Evento = {
      id: bozza.id || String(Date.now()),
      title: bozza.titolo,
      start: bozza.ora ? `${bozza.data}T${bozza.ora}` : bozza.data,
      dettagli: bozza.dettagli,
    };
    salva([...eventi.filter((x) => x.id !== evento.id), evento]);
    setBozza(null);
    setMessaggio("Evento salvato.");
  }

  function modifica(id: string) {
    const ev = eventi.find((x) => x.id === id);
    if (!ev) return;
    const [data, ora = ""] = ev.start.split("T");
    setBozza({ id, titolo: ev.title, data, ora, dettagli: ev.dettagli, altreDate: [] });
    setMessaggio("Modifica l’evento o eliminalo.");
  }

  function elimina() {
    if (!bozza) return;
    salva(eventi.filter((x) => x.id !== bozza.id));
    setBozza(null);
    setMessaggio("Evento eliminato.");
  }

  const campo = "w-full rounded border border-gray-400 p-2";
  const bottone = "rounded bg-purple-800 px-4 py-2 text-white";
  const secondario = "rounded border border-gray-400 px-4 py-2";

  return (
    <main className="min-h-screen bg-white p-4 text-black" style={{ colorScheme: "light" }}>
      <h1 className="mb-4 border-b-4 border-purple-800 pb-2 text-3xl font-bold">Belluzzi Calendar</h1>

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <section className="space-y-3">
          <label className="block font-semibold">
            Carica una circolare
            <input type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={caricaFile} disabled={occupato} className={`${campo} mt-1 font-normal`} />
          </label>

          <label className="block font-semibold">
            Oppure incolla il testo di un’email
            <textarea value={testoEmail} onChange={(e) => setTestoEmail(e.target.value)} rows={4} className={`${campo} mt-1 font-normal`} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={bottone} disabled={!testoEmail.trim()} onClick={() => setBozza(analizza(testoEmail, "Impegno da email"))}>
              Leggi il testo
            </button>
            <button className={secondario} onClick={() => setBozza(BOZZA_VUOTA)}>Aggiungi a mano</button>
          </div>

          <p role="status">{messaggio}</p>

          {bozza && (
            <div className="space-y-2 border-t border-gray-300 pt-3">
              <input aria-label="Titolo" placeholder="Titolo" className={campo} value={bozza.titolo} onChange={(e) => setBozza({ ...bozza, titolo: e.target.value })} />
              <input aria-label="Data" type="date" className={campo} value={bozza.data} onChange={(e) => setBozza({ ...bozza, data: e.target.value })} />
              {bozza.altreDate.length > 1 && (
                <div className="flex flex-wrap gap-2 text-sm">
                  <span>Date trovate:</span>
                  {bozza.altreDate.map((d) => (
                    <button key={d} className="underline" onClick={() => setBozza({ ...bozza, data: d })}>
                      {d.split("-").reverse().join("/")}
                    </button>
                  ))}
                </div>
              )}
              <input aria-label="Ora" type="time" className={campo} value={bozza.ora} onChange={(e) => setBozza({ ...bozza, ora: e.target.value })} />
              <textarea aria-label="Dettagli" placeholder="Dettagli e destinatari" className={campo} value={bozza.dettagli} onChange={(e) => setBozza({ ...bozza, dettagli: e.target.value })} />
              <div className="flex flex-wrap gap-2">
                <button className={bottone} onClick={conferma}>Salva evento</button>
                <button className={secondario} onClick={() => setBozza(null)}>Annulla</button>
                {bozza.id && <button className="px-2 py-2 text-red-700 underline" onClick={elimina}>Elimina</button>}
              </div>
            </div>
          )}
        </section>

        <section>
          {pronto && <FullCalendar
            plugins={[themePlugin, dayGridPlugin, timeGridPlugin, listPlugin]}
            initialView="dayGridMonth"
            locale={itLocale}
            headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,listMonth" }}
            events={eventi}
            eventClick={(info) => modifica(info.event.id)}
          />}
        </section>
      </div>
    </main>
  );
}