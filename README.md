# 📅 Belluzzi Calendar PWA

**Progressive Web App (PWA)** calendario sviluppata per l'Istituto **"Belluzzi da Vinci"**, progettata per essere integrata nel portale scolastico e automatizzare la gestione e la consultazione delle circolari e degli impegni di docenti e studenti.

---

## 🎯 Obiettivi del Progetto
* **Centralizzazione:** Unificare in un unico calendario le circolari pubblicate su Argo e gli impegni comunicati tramite email (Gmail).
* **Automazione senza AI:** Estrarre automaticamente date, orari, oggetto e destinatari da file **PDF, Word (.docx) e immagini (.png/.jpg)** utilizzando librerie di parsing deterministico, OCR ed Espressioni Regolari (Regex), senza l'ausilio di Intelligenza Artificiale.
* **Accessibilità (PWA):** Garantire l'installazione su dispositivi desktop e mobile, supporto offline e tempi di caricamento rapidi.

---

## 🛠️ Stack Tecnologico Previsto
* **Frontend:** React / Next.js (deploy su Vercel)
* **Interfaccia Calendario:** FullCalendar / React Big Calendar
* **Parsing Documenti & OCR (No-AI):**
  * `pdfjs-dist` (estrazione testo da PDF)
  * `mammoth` (estrazione testo da file Word `.docx`)
  * `tesseract.js` (riconoscimento ottico caratteri per immagini PNG/JPG)
  * **Regex (Espressioni Regolari)** per il riconoscimento strutturato di date, ore e numeri di circolare
* **Database & Backend:** Supabase / PostgreSQL
* **Integrazione Email:** Gmail API / Google Calendar API

---

## 📂 Struttura del Repository
```text
├── docs/          # Documentazione tecnica, diagrammi e wireframe
├── public/        # Asset statici, manifest.json e Service Worker (PWA)
└── src/           # Codice sorgente dell'applicazione
