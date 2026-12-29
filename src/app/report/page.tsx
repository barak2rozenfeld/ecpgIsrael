"use client";

import { Suspense, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Background from "@/components/Background";
import EmailReportDialog from "@/components/EmailReportDialog";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import Navbar from "@/components/Navbar";
import ReportDocument, { UnapprovedPrintNote } from "@/components/ReportDocument";
import ReportPlanTools, {
  type PlanFeatures,
  type SavedReport,
} from "@/components/ReportPlanTools";
import { ReportSaveStatus, UnsavedDrafts } from "@/components/ReportSaveStatus";
import {
  HILI_REVIEW,
  REPORT_ROWS,
  emptyReportForm,
  fillEmptyFields,
  forKindergarten,
  kindergartenKey,
  newVisitForm,
  reportFileName,
  reportToForm,
  sameReportForm,
  type ReportForm,
} from "@/lib/report-form";
import { ReportDoc, settleSaves, type SaveStatus } from "@/lib/report-doc";
import { sendReport } from "@/lib/report-save-client";
import {
  listLocalDrafts,
  purgeLocalDrafts,
  removeLocalDraft,
  writeLocalDraft,
  type LocalDraft,
} from "@/lib/local-drafts";
import { israelToday } from "@/lib/report-dates";
import { registerUnsavedWork } from "@/lib/unsaved-work";
import { buildReportPdf } from "@/lib/report-pdf";
import { downloadReportDocx } from "@/lib/report-docx";
import {
  SHARE_BLOCKED_NOTE,
  SHARE_FALLBACK_NOTE,
  SHARE_READY_NOTE,
  pdfFileFromBlob,
  reportShareText,
  sharePreparedPdf,
  whatsappLink,
} from "@/lib/share-report";
import { applyChanges, isBlankReport } from "@/lib/hili-changes";
import {
  HILI_HANDOFF_EVENT,
  publishLiveReport,
  registerLiveExport,
  storeHandoff,
  takeHandoff,
  type HiliHandoff,
} from "@/lib/hili-bridge";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

const rows = REPORT_ROWS;
type FormState = ReportForm;

function emptyForm(): FormState {
  return {
    ...emptyReportForm(),
    reportDate: israelToday(),
  };
}

function newSource() {
  return { id: crypto.randomUUID(), isNew: true, updatedAt: null };
}

async function fetchReport(id: string): Promise<SavedReport | "missing" | "error"> {
  try {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (res.status === 404) return "missing";
    if (!res.ok) return "error";
    const json = (await res.json()) as { report?: SavedReport };
    return json.report ?? "error";
  } catch {
    return "error";
  }
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <>
          <Background />
          <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
            טעינת אזור הדוח…
          </p>
          <Footer />
        </>
      }
    >
      <ReportPageInner />
    </Suspense>
  );
}

function ReportPageInner() {
  const searchParams = useSearchParams();
  const openReportId = searchParams.get("id");
  const copyFromId = searchParams.get("from");
  const visitId = searchParams.get("visit");
  const restoreId = searchParams.get("restore");
  const [userId, setUserId] = useState<string | null>(null);
  const [checking, setChecking] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const supabase = createClient();

    async function check(first: boolean) {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (cancelled) return;
      // A lost connection is not a sign-out, so the open report stays.
      if (first || user || error?.name === "AuthSessionMissingError") {
        setUserId(user?.id ?? null);
      }
      setChecking(false);
    }

    check(true).catch(() => {
      if (!cancelled) setChecking(false);
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") check(false).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <>
      <Background />
      {isSupabaseConfigured ? (
        <Navbar />
      ) : (
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="דוח הדרכה, דף הבית">
            <Logo />
          </Link>
        </header>
      )}

      <main id="main" tabIndex={-1} className="flex-1">
        {checking ? (
          <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
            טעינת אזור הדוח…
          </p>
        ) : userId ? (
          // Another user or another report always starts from a clean form.
          <ReportForm
            key={[userId, openReportId, copyFromId, visitId, restoreId].join("|")}
            userId={userId}
            openReportId={openReportId}
            copyFromId={copyFromId}
            visitId={visitId}
            restoreId={restoreId}
          />
        ) : isSupabaseConfigured ? (
          <RedirectToLogin />
        ) : (
          <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
            ההתחברות עדיין לא הופעלה.
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}

function RedirectToLogin() {
  const router = useRouter();
  useEffect(() => {
    const here = `${window.location.pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(here)}`);
  }, [router]);
  return (
    <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
      מעבר להתחברות…
    </p>
  );
}

type SaveView = { status: SaveStatus; message: string; missing: boolean };
const IDLE_SAVE: SaveView = { status: "idle", message: "", missing: false };

function ReportForm({
  userId,
  openReportId,
  copyFromId,
  visitId,
  restoreId,
}: {
  userId: string;
  openReportId: string | null;
  copyFromId: string | null;
  /** A new, empty report for the kindergarten of this saved report. */
  visitId: string | null;
  restoreId: string | null;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [delivered, setDelivered] = useState(false);
  const [save, setSave] = useState<SaveView>(IDLE_SAVE);
  const [formError, setFormError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [features, setFeatures] = useState<PlanFeatures | null>(null);
  const [planFailed, setPlanFailed] = useState(false);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [sourceError, setSourceError] = useState("");
  const [notice, setNotice] = useState("");
  const [undoForm, setUndoForm] = useState<FormState | null>(null);
  const [drafts, setDrafts] = useState<LocalDraft[]>([]);
  const [startStep, setStartStep] = useState<"ask" | "pick" | "form">("form");
  /** The kindergarten of the new, empty report that was just opened. */
  const [newVisitName, setNewVisitName] = useState("");
  const isNewReport = !openReportId && !copyFromId && !visitId;
  const sourceReportId = openReportId || copyFromId;
  const backHref = sourceReportId
    ? `/history/${encodeURIComponent(sourceReportId)}`
    : visitId
      ? "/history"
      : "/home";
  const backLabel = sourceReportId ? "חזרה לדוח" : visitId ? "חזרה לדוחות שלי" : "חזרה לאזור שלי";
  const reportRef = useRef<HTMLDivElement>(null);
  const reportsRef = useRef<SavedReport[]>([]);
  const formRef = useRef(form);
  /** The open report. It owns the id, the version, and the save queue. */
  const docRef = useRef<ReportDoc | null>(null);
  const canSaveRef = useRef(false);
  const pdfTimer = useRef<number | null>(null);
  const preparedShareRef = useRef<{
    key: string;
    file: File;
    pdf: Awaited<ReturnType<typeof buildReportPdf>>;
  } | null>(null);
  const [shareNeedsTap, setShareNeedsTap] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  const [reportsFailed, setReportsFailed] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [actionsVisible, setActionsVisible] = useState(false);

  /* ---------- Opening a report ---------- */

  function refreshDrafts() {
    setDrafts(
      listLocalDrafts(userId).filter(
        (draft) => draft.docId !== docRef.current?.id && !isBlankReport(draft.form)
      )
    );
  }

  /**
   * Show another report. The previous one keeps its own save queue, so its
   * last text is still saved to its own id and never to this one.
   */
  function openDoc(
    next: FormState,
    source: { id: string; isNew: boolean; updatedAt: string | null },
    edited = false
  ) {
    const previous = docRef.current;
    const doc = new ReportDoc({
      ...source,
      canSave: canSaveRef.current,
      send: (payload) => sendReport(payload, userId),
      storeDraft: (owner, text) => {
        if (!text) {
          removeLocalDraft(userId, owner.id);
          return;
        }
        writeLocalDraft({
          userId,
          docId: owner.id,
          isNew: owner.isNew,
          updatedAt: owner.updatedAt,
          form: text,
        });
      },
      onStatus: (owner) => {
        if (docRef.current !== owner) return;
        setSave({
          status: owner.status,
          message: owner.message,
          missing: owner.missing,
        });
      },
      onSaved: (owner, saved) => {
        rememberSaved(owner, saved);
        // After the first save, a refresh reopens this report instead of copying
        // the previous one again or opening another blank report.
        if (docRef.current !== owner) return;
        const openId = new URLSearchParams(window.location.search).get("id");
        if (openId === owner.id) return;
        const url = `/report?id=${encodeURIComponent(owner.id)}`;
        window.history.replaceState(window.history.state, "", url);
      },
    });
    docRef.current = doc;
    formRef.current = next;
    preparedShareRef.current = null;
    setForm(next);
    setCurrentReportId(doc.id);
    setSave(IDLE_SAVE);
    setStartStep("form");
    setDelivered(false);
    setShareNeedsTap(false);
    setShareNote("");
    setShareLink("");
    setFormError("");
    setSourceError("");
    setNotice("");
    setNewVisitName("");
    setUndoForm(null);
    if (edited) doc.edit(next);
    (previous?.flush() ?? Promise.resolve())
      .catch(() => {
        /* the text stays in this browser and is offered below */
      })
      .finally(refreshDrafts);
  }

  function applyReport(report: SavedReport, asCopy = false) {
    const next = reportToForm(report);
    if (asCopy) {
      // The Hili review mark is copied too, because the text is the same text.
      next.reportDate = israelToday();
    }
    openDoc(
      next,
      asCopy
        ? newSource()
        : { id: report.id, isNew: false, updatedAt: report.updated_at }
    );
  }

  /** A new report. It is saved by itself, and the earlier ones are not touched. */
  function openNewVisit(source: SavedReport, all: SavedReport[]) {
    const next: FormState = { ...newVisitForm(source, all), reportDate: israelToday() };
    openDoc(next, newSource());
    setNewVisitName(next.kindergartenName);
  }

  function restoreDraft(draft: LocalDraft) {
    openDoc(
      { ...emptyReportForm(), ...draft.form },
      { id: draft.docId, isNew: draft.isNew, updatedAt: draft.updatedAt },
      true
    );
    setNotice("שוחזר הטקסט האחרון שנכתב בדפדפן הזה.");
  }

  function deleteDraft(draft: LocalDraft) {
    removeLocalDraft(userId, draft.docId);
    refreshDrafts();
  }

  /** Keep the list on this screen current, without loading every report again. */
  function rememberSaved(doc: ReportDoc, saved: FormState) {
    const savedAt = doc.updatedAt ?? new Date().toISOString();
    setReports((current) => {
      const existing = current.find((report) => report.id === doc.id);
      const item: SavedReport = {
        id: doc.id,
        kindergarten_name: saved.kindergartenName,
        instructor_name: saved.instructorName,
        report_date: saved.reportDate,
        created_at: existing?.created_at ?? savedAt,
        updated_at: savedAt,
        data: saved,
      };
      return existing
        ? current.map((report) => (report.id === doc.id ? item : report))
        : [item, ...current];
    });
  }

  async function runHandoff(handoff: HiliHandoff, known: SavedReport[] = reportsRef.current) {
    if (handoff.kind === "new") {
      openDoc(emptyForm(), newSource());
      return;
    }
    if (handoff.kind === "open" || handoff.kind === "visit") {
      const report = await fetchReport(handoff.id);
      if (typeof report !== "string") {
        if (handoff.kind === "visit") openNewVisit(report, known);
        else applyReport(report, handoff.asCopy);
        return;
      }
      if (!docRef.current) openDoc(emptyForm(), newSource());
      setSourceError("לא ניתן לטעון את הדוח הקודם.");
      return;
    }
    // Hili's changes go only to the report they were written for.
    if (docRef.current?.id !== handoff.docId) {
      const draft = listLocalDrafts(userId).find((item) => item.docId === handoff.docId);
      const report =
        draft || handoff.isNew || !canSaveRef.current
          ? "missing"
          : await fetchReport(handoff.docId);
      if (draft) restoreDraft(draft);
      else if (typeof report !== "string") applyReport(report);
      else if (report === "missing") {
        openDoc(emptyForm(), { id: handoff.docId, isNew: true, updatedAt: null });
      } else {
        storeHandoff(userId, handoff);
        if (!docRef.current) openDoc(emptyForm(), newSource());
        setSourceError("לא ניתן לטעון את הדוח שהטיוטה של הילי שייכת אליו. אפשר לרענן את העמוד ולנסות שוב.");
        return;
      }
    }
    const before = formRef.current;
    const filled = applyChanges(before, handoff.changes);
    updateForm(sameReportForm(before, filled) ? filled : { ...filled, [HILI_REVIEW]: "1" });
    setStartStep("form");
  }

  /** Open the report from the address, together with text that was not saved. */
  function openFromAddress(report: SavedReport) {
    const draft = listLocalDrafts(userId).find((item) => item.docId === report.id);
    if (draft && draft.updatedAt === report.updated_at) {
      restoreDraft(draft);
      return;
    }
    if (draft) {
      // A newer version is stored. Offer the local text as a separate report.
      writeLocalDraft({ ...draft, docId: crypto.randomUUID(), isNew: true, updatedAt: null });
      removeLocalDraft(userId, draft.docId);
    }
    applyReport(report);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      await settleSaves();
      purgeLocalDrafts(userId);
      const planRes = await fetch("/api/account/plan").catch(() => null);
      if (cancelled) return;
      if (!planRes?.ok) {
        setPlanFailed(true);
        openDoc(emptyForm(), newSource());
        return;
      }
      const plan = (await planRes.json()) as PlanFeatures;
      if (cancelled) return;
      canSaveRef.current = plan.canSaveHistory;
      setFeatures(plan);
      setBrandLogo(plan.brandLogo);

      let loaded: SavedReport[] = [];
      if (plan.canSaveHistory) {
        const reportsRes = await fetch("/api/reports", { cache: "no-store" }).catch(() => null);
        if (reportsRes?.ok) {
          loaded = ((await reportsRes.json()) as { reports?: SavedReport[] }).reports ?? [];
        } else {
          setReportsFailed(true);
        }
        if (cancelled) return;
        setReports(loaded);
        // The last save of a closed page may have arrived without an answer.
        for (const draft of listLocalDrafts(userId)) {
          const stored = loaded.find((report) => report.id === draft.docId);
          if (stored && sameReportForm(reportToForm(stored), draft.form)) {
            removeLocalDraft(userId, draft.docId);
          }
        }
      }

      if (restoreId) {
        const draft = listLocalDrafts(userId).find((item) => item.docId === restoreId);
        const stored = loaded.find((report) => report.id === restoreId);
        if (draft) return restoreDraft(draft);
        if (stored) return applyReport(stored);
      }

      const handoff = takeHandoff(userId);
      if (handoff) return runHandoff(handoff, loaded);

      const sourceId = plan.canSaveHistory ? openReportId || copyFromId || visitId : null;
      if (sourceId) {
        const report = await fetchReport(sourceId);
        if (cancelled) return;
        if (typeof report === "string") {
          openDoc(emptyForm(), newSource());
          setSourceError("לא ניתן לטעון את הדוח הקודם. נפתח כאן דוח חדש וריק.");
        } else if (openReportId) openFromAddress(report);
        else if (copyFromId) applyReport(report, true);
        else openNewVisit(report, loaded);
        return;
      }

      refreshDrafts();
      if (loaded.some((report) => report.kindergarten_name.trim())) setStartStep("ask");
      else openDoc(emptyForm(), newSource());
    }

    load()
      .catch(() => {
        // Keep the form usable even if something failed to load.
        if (!cancelled && !docRef.current) openDoc(emptyForm(), newSource());
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
    // The component is mounted again for every user and every address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Links with the rest of the site ---------- */

  useEffect(() => {
    reportsRef.current = reports;
  }, [reports]);

  useEffect(() => {
    publishLiveReport(
      hydrated && startStep === "form" && currentReportId
        ? { docId: currentReportId, form }
        : null
    );
  }, [form, hydrated, startStep, currentReportId]);

  useEffect(() => {
    if (!hydrated) return;
    const onHandoff = () => {
      const handoff = takeHandoff(userId);
      if (handoff) void runHandoff(handoff);
    };
    window.addEventListener(HILI_HANDOFF_EVENT, onHandoff);
    // Hili may have answered while the screen was still loading.
    onHandoff();
    return () => window.removeEventListener(HILI_HANDOFF_EVENT, onHandoff);
    // runHandoff reads refs, so it always works on the open report.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, userId]);

  useEffect(() => {
    const flushQuietly = () => {
      docRef.current?.flush().catch(() => {
        /* the status already shows the problem */
      });
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") flushQuietly();
    };
    window.addEventListener("pagehide", flushQuietly);
    window.addEventListener("online", flushQuietly);
    document.addEventListener("visibilitychange", onHidden);
    const unregister = registerUnsavedWork({
      isActive: () => docRef.current !== null,
      flush: async () => {
        await docRef.current?.flush();
        return !docRef.current?.dirty;
      },
      survivesReload: () => {
        const doc = docRef.current;
        return (
          !doc?.dirty || listLocalDrafts(userId).some((draft) => draft.docId === doc.id)
        );
      },
      discard: () => docRef.current?.discard(),
      resumeUrl: () => {
        const doc = docRef.current;
        if (!doc) return null;
        if (doc.dirty) return `/report?restore=${encodeURIComponent(doc.id)}`;
        return doc.isNew ? "/report" : `/report?id=${encodeURIComponent(doc.id)}`;
      },
    });
    return () => {
      window.removeEventListener("pagehide", flushQuietly);
      window.removeEventListener("online", flushQuietly);
      document.removeEventListener("visibilitychange", onHidden);
      unregister();
      publishLiveReport(null);
      const doc = docRef.current;
      if (doc?.canSave && doc.dirty) {
        doc
          .flush()
          .then(() => router.refresh())
          .catch(() => {
            /* the text stays in this browser */
          });
      }
    };
  }, [router, userId]);

  /* ---------- Editing ---------- */

  function updateForm(next: FormState) {
    formRef.current = next;
    setForm(next);
    setUndoForm(null);
    setDelivered(false);
    docRef.current?.edit(next);
  }

  function set(name: string, value: string) {
    updateForm({ ...formRef.current, [name]: value });
  }

  const existingKindergartens = (() => {
    const seen = new Map<string, SavedReport>();
    for (const report of reports) {
      const key = kindergartenKey(report.kindergarten_name);
      if (key && !seen.has(key)) seen.set(key, report);
    }
    return [...seen.values()];
  })();

  function startNewKindergarten() {
    openDoc(emptyForm(), newSource());
  }

  function startExistingKindergarten(report: SavedReport) {
    openNewVisit(report, reports);
  }

  function continueLastVisit(report: SavedReport) {
    const before = formRef.current;
    updateForm(fillEmptyFields(before, reportToForm(report)));
    setUndoForm(before);
    setNotice(
      `השדות הריקים מולאו מהביקור הקודם במעון${report.report_date ? `, ${report.report_date}` : ""}. מה שכבר נכתב לא השתנה.`
    );
  }

  /* ---------- Two versions of the same report ---------- */

  async function loadLatestVersion() {
    const doc = docRef.current;
    if (!doc) return;
    const report = await fetchReport(doc.id);
    if (typeof report === "string") {
      setSourceError("לא ניתן לטעון את הגרסה העדכנית כרגע. אפשר לנסות שוב.");
      return;
    }
    doc.discard();
    applyReport(report);
  }

  function saveAsSeparateReport() {
    docRef.current?.discard();
    openDoc(formRef.current, newSource(), true);
    setNotice("הטקסט נשמר כדוח נפרד.");
  }

  async function leave(event: MouseEvent<HTMLAnchorElement>) {
    const doc = docRef.current;
    if (!doc?.canSave || !doc.dirty) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    await saveBeforeExport();
    router.push(backHref);
  }

  /* ---------- PDF, sharing, and printing ---------- */

  /** Text that Hili wrote leaves the site only after a person approved it. */
  const needsHiliReview = form[HILI_REVIEW] === "1";

  /** Try to save first. A failed save never blocks the PDF itself. */
  async function saveBeforeExport() {
    const doc = docRef.current;
    if (!doc?.canSave) return;
    await Promise.race([
      doc.save(formRef.current).catch(() => {
        /* the status line shows that the report was not saved */
      }),
      new Promise((resolve) => setTimeout(resolve, 6000)),
    ]);
  }

  useEffect(() => {
    const node = actionsRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => setActionsVisible(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "300px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hydrated, startStep]);

  // The share file is made ahead of time, so sharing works with one tap. It is
  // made only when the buttons are near, and not after every pause in writing.
  useEffect(() => {
    if (!hydrated || startStep !== "form" || !actionsVisible) return;
    if (!form.kindergartenName.trim() || !form.instructorName.trim()) return;
    if (form[HILI_REVIEW] === "1") return;
    if (pdfTimer.current) window.clearTimeout(pdfTimer.current);
    pdfTimer.current = window.setTimeout(() => {
      prepareShareFile().catch(() => {
        preparedShareRef.current = null;
      });
    }, 1200);
    return () => {
      if (pdfTimer.current) window.clearTimeout(pdfTimer.current);
    };
    // prepareShareFile reads the latest form and report node.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, brandLogo, hydrated, startStep, actionsVisible]);

  function fileName() {
    return reportFileName(form);
  }

  function shareKey() {
    return JSON.stringify({ form, brandLogo });
  }

  async function buildPdf() {
    const node = reportRef.current;
    if (!node) throw new Error("report node missing");
    return buildReportPdf(node);
  }

  async function prepareShareFile() {
    const pdf = await buildPdf();
    const file = await pdfFileFromBlob(pdf.output("blob"), fileName());
    preparedShareRef.current = { key: shareKey(), file, pdf };
    return preparedShareRef.current;
  }

  async function deliverPreparedShare(
    prepared: NonNullable<typeof preparedShareRef.current>
  ) {
    const result = await sharePreparedPdf({
      file: prepared.file,
      title: form.kindergartenName,
      text: reportShareText(form.kindergartenName),
      download: () => prepared.pdf.save(fileName()),
    });
    if (result === "needs-tap") {
      setShareNeedsTap(true);
      setShareNote(SHARE_READY_NOTE);
      return;
    }
    setShareNeedsTap(false);
    if (result === "fallback") setShareNote(SHARE_FALLBACK_NOTE);
    if (result === "blocked") {
      setShareNote(SHARE_BLOCKED_NOTE);
      setShareLink(whatsappLink(reportShareText(form.kindergartenName)));
    }
    if (result === "shared" || result === "fallback" || result === "blocked") {
      docRef.current?.markDelivered();
      void saveBeforeExport();
    }
  }

  /** Reads the latest text, because Hili may add to it while a save is running. */
  function missingRequired() {
    const latest = formRef.current;
    const noName = !latest.kindergartenName.trim();
    if (noName || !latest.instructorName.trim()) {
      setFormError("נא למלא את שם המעון ואת שם המדריכה או המדריך");
      document.getElementById(noName ? "field-kindergarten" : "field-instructor")?.focus();
      return true;
    }
    if (latest[HILI_REVIEW] === "1") {
      setFormError("הילי מילאה חלק מהדוח. לפני הורדה, שיתוף או הדפסה צריך לבדוק אותו וללחוץ על בדקתי ואישרתי.");
      document.getElementById("hili-approve")?.focus();
      return true;
    }
    setFormError("");
    return false;
  }

  async function handleDownload() {
    if (missingRequired()) return;
    setBusy(true);
    try {
      await saveBeforeExport();
      if (missingRequired()) return;
      const pdf = await buildPdf();
      pdf.save(fileName());
      docRef.current?.markDelivered();
      setDelivered(true);
    } catch (e) {
      console.error("pdf failed", e);
      setFormError("לא הצלחנו ליצור את קובץ ה־PDF. אפשר לנסות שוב, או להשתמש בהדפסה.");
    } finally {
      setBusy(false);
    }
  }

  async function handleWord() {
    if (missingRequired()) return;
    setBusy(true);
    try {
      await saveBeforeExport();
      if (missingRequired()) return;
      await downloadReportDocx(formRef.current, brandLogo);
      docRef.current?.markDelivered();
      setDelivered(true);
    } catch (e) {
      console.error("word failed", e);
      setFormError("לא הצלחנו ליצור את קובץ ה־Word. אפשר לנסות שוב, או להוריד PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEmail() {
    if (missingRequired()) return;
    setBusy(true);
    await saveBeforeExport();
    setBusy(false);
    if (missingRequired()) return;
    setEmailOpen(true);
  }

  async function handlePrint() {
    if (missingRequired()) return;
    setBusy(true);
    await saveBeforeExport();
    setBusy(false);
    if (missingRequired()) return;
    window.print();
  }

  function handleShare() {
    if (missingRequired()) return;
    setShareNote("");
    setShareLink("");
    const prepared = preparedShareRef.current;
    if (prepared && prepared.key === shareKey()) {
      setBusy(true);
      deliverPreparedShare(prepared)
        .catch(shareFailed)
        .finally(() => setBusy(false));
      return;
    }

    setBusy(true);
    prepareShareFile()
      .then((ready) => deliverPreparedShare(ready))
      .catch(shareFailed)
      .finally(() => setBusy(false));
  }

  function shareFailed(error: Error) {
    console.error("share failed", error);
    setFormError("השיתוף לא הצליח. אפשר להוריד את קובץ ה־PDF ולצרף אותו בוואטסאפ.");
  }

  // Registered after every render, so Hili's chat always works on the current text.
  useEffect(() => {
    if (!hydrated || startStep !== "form") return;
    return registerLiveExport({
      save: saveBeforeExport,
      delivered: () => {
        docRef.current?.markDelivered();
        setDelivered(true);
      },
      print: () => void handlePrint(),
      review: () => void missingRequired(),
    });
  });

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-32">
        <p className="mb-4">
          <Link
            href={backHref}
            onClick={leave}
            className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            {backLabel}
          </Link>
        </p>
        <p role="status" className="rounded-[2rem] border border-white/80 bg-white/85 px-6 py-16 text-center text-sm text-slate-700">
          {openReportId || copyFromId ? "טעינת הדוח הקודם" : visitId ? "פתיחת דוח חדש" : "טעינה"}
        </p>
      </div>
    );
  }

  if (isNewReport && startStep !== "form") {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-32">
        <p className="mb-4">
          <Link
            href={backHref}
            onClick={leave}
            className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            {backLabel}
          </Link>
        </p>
        <UnsavedDrafts drafts={drafts} onRestore={restoreDraft} onDelete={deleteDraft} />
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-2xl shadow-violet-900/10 backdrop-blur sm:p-8">
          {startStep === "ask" ? (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">דוח חדש</h1>
              <p className="mt-2 text-sm text-slate-700">
                אפשר לבחור מעון שכבר יש עליו דוח, או להתחיל מעון חדש.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStartStep("pick")}
                  className="rounded-2xl border border-violet-200 bg-violet-50 px-5 py-6 text-right hover:bg-violet-100"
                >
                  <span className="block text-lg font-extrabold text-slate-900">מעון קיים</span>
                  <span className="mt-2 block text-sm text-slate-700">
                    בחירת מעון מתוך הדוחות שכבר נשמרו.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={startNewKindergarten}
                  className="rounded-2xl border border-violet-200 bg-white px-5 py-6 text-right hover:bg-violet-50"
                >
                  <span className="block text-lg font-extrabold text-slate-900">מעון חדש</span>
                  <span className="mt-2 block text-sm text-slate-700">
                    פתיחת טופס ריק למעון שעדיין אין עליו דוח.
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">בחירת מעון קיים</h1>
              <p className="mt-2 text-sm text-slate-700">
                ייפתח דוח חדש וריק עם פרטי המעון בלבד. הדוחות הקודמים נשארים שמורים.
              </p>
              <ul className="mt-6 space-y-2">
                {existingKindergartens.map((report) => (
                  <li key={report.id}>
                    <button
                      type="button"
                      onClick={() => startExistingKindergarten(report)}
                      className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-right ring-1 ring-slate-200 hover:bg-violet-50"
                    >
                      <span className="text-sm font-semibold text-slate-900">
                        {report.kindergarten_name}
                      </span>
                      <span className="text-sm text-slate-600">
                        {report.report_date || "בלי תאריך"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setStartStep("ask")}
                className="mt-5 text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
              >
                חזרה לבחירה
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 pb-32">
      <p className="mb-4">
        <Link
          href={backHref}
          onClick={leave}
          className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          {backLabel}
        </Link>
      </p>
      <UnsavedDrafts drafts={drafts} onRestore={restoreDraft} onDelete={deleteDraft} />
      <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-2xl shadow-violet-900/10 backdrop-blur sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900">
          דוח הדרכה במעון
        </h1>
        <p className="mt-1 text-sm text-slate-700">
          אפשר למלא את הפרטים ואת טבלת ההדרכה, ואז להוריד PDF או Word, או לשלוח בוואטסאפ ובמייל.
          שדות המסומנים בכוכבית הם חובה להפקת הדוח.
        </p>
        {openReportId && currentReportId === openReportId ? (
          <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950">
            נפתח דוח שמור לעריכה. השינויים נשמרים אוטומטית, ואחר כך אפשר להוריד, לשלוח או להדפיס.
          </p>
        ) : null}
        {copyFromId && !openReportId && !sourceError ? (
          <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950">
            הטופס מולא לפי הדוח הקודם, כולל הפרטים, שמות הצוות וההערות לביקור הבא. אפשר לערוך את מה שהשתנה, וההעתק נשמר כדוח חדש אחרי השינוי הראשון.
          </p>
        ) : null}
        {newVisitName && !sourceError ? (
          <p role="status" className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950">
            נפתח דוח חדש {forKindergarten(newVisitName)}. הדוחות הקודמים נשארים שמורים. הדוח החדש נשמר אחרי שמתחילים לכתוב.
          </p>
        ) : null}
        {sourceError ? (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {sourceError}
          </p>
        ) : null}
        {planFailed ? (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            לא הצלחנו לטעון את פרטי המסלול, ולכן הדוח לא נשמר כרגע באתר. אפשר להמשיך לכתוב. הטקסט נשמר בדפדפן הזה, ואחרי רענון העמוד אפשר לשחזר אותו.
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            {notice}{" "}
            {undoForm ? (
              <button
                type="button"
                onClick={() => {
                  updateForm(undoForm);
                  setNotice("המילוי בוטל.");
                }}
                className="font-bold underline underline-offset-2"
              >
                ביטול המילוי
              </button>
            ) : null}
          </p>
        ) : null}
        {features?.canSaveHistory ? (
          <p className="mt-4 text-sm text-slate-700">
            במסלול הזה הדוח נשמר אוטומטית באתר. אחרי השמירה אפשר להוריד, לשלוח או להדפיס.
          </p>
        ) : null}
        {features ? (
          <div className="mt-5">
            <ReportPlanTools
              features={features}
              reports={reports}
              brandLogo={brandLogo}
              kindergartenName={form.kindergartenName}
              currentReportId={currentReportId}
              onContinueLastVisit={continueLastVisit}
            />
          </div>
        ) : null}
        {formError && (
          <p id="report-form-error" role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {formError}
          </p>
        )}
        {shareNote ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            {shareNote}
            {shareLink ? (
              <>
                {" "}
                <a href={shareLink} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                  פתיחת וואטסאפ
                  <span className="sr-only"> (נפתח בחלון חדש)</span>
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        {reportsFailed ? (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            לא הצלחנו לטעון את הדוחות הקודמים, ולכן הם לא מוצגים כאן. הם לא נמחקו. אפשר להמשיך למלא, ולרענן את העמוד כדי לראות אותם.
          </p>
        ) : null}
        {needsHiliReview ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500 bg-amber-50 px-4 py-3">
            <p className="text-sm font-semibold text-amber-950">
              הילי מילאה חלק מהדוח, והוא עדיין לא אושר. צריך לעבור על הפרטים ולאשר, ואז אפשר להוריד, לשתף או להדפיס.
            </p>
            <button
              id="hili-approve"
              type="button"
              onClick={() => {
                setFormError("");
                updateForm({ ...formRef.current, [HILI_REVIEW]: "" });
                actionsRef.current?.querySelector("button")?.focus({ preventScroll: true });
              }}
              className="rounded-full bg-amber-900 px-4 py-2 text-sm font-bold text-white"
            >
              בדקתי ואישרתי
            </button>
          </div>
        ) : null}

        {/* Top details */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="שם המעון" required>
            <input
              id="field-kindergarten"
              value={form.kindergartenName}
              onChange={(e) => set("kindergartenName", e.target.value)}
              className={inputCls}
              placeholder="לדוגמה: מעון הדקל"
              required
              aria-required="true"
              aria-invalid={Boolean(formError) && !form.kindergartenName.trim()}
              aria-describedby={formError ? "report-form-error" : undefined}
            />
          </Field>
          <Field label="כתובת">
            <input
              value={form.kindergartenAddress}
              onChange={(e) => set("kindergartenAddress", e.target.value)}
              className={inputCls}
              placeholder="רחוב, מספר ועיר"
            />
          </Field>
          <Field label="סמל מעון">
            <input
              value={form.kindergartenSymbol}
              onChange={(e) => set("kindergartenSymbol", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="רשות">
            <input
              value={form.authority}
              onChange={(e) => set("authority", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="תאריך" hint="יום/חודש/שנה">
            <input
              value={form.reportDate}
              onChange={(e) => set("reportDate", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="שם המדריכה או המדריך" required>
            <input
              id="field-instructor"
              value={form.instructorName}
              onChange={(e) => set("instructorName", e.target.value)}
              className={inputCls}
              placeholder="שם מלא"
              autoComplete="name"
              required
              aria-required="true"
              aria-invalid={Boolean(formError) && !form.instructorName.trim()}
              aria-describedby={formError ? "report-form-error" : undefined}
            />
          </Field>
        </div>

        {/* Table rows */}
        <h2 className="sr-only">תוכן ההדרכה לפי כיתות</h2>
        <div className="mt-9 space-y-5">
          {rows.map((r) => (
            <div
              key={r.key}
              className="rounded-2xl border border-slate-100 p-5"
              style={{ background: r.bg }}
            >
              <div className="flex flex-col gap-3">
                <h3 className="text-lg font-bold" style={{ color: r.color }}>
                  {r.label}
                </h3>
                {r.staff && (
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-slate-800">
                      שמות הצוות, {r.label}
                    </span>
                    <textarea
                      value={form[`${r.key}Staff`] ?? ""}
                      onChange={(e) => set(`${r.key}Staff`, e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 outline-none sm:text-sm focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
                      placeholder="אפשר לכתוב את שמות הצוות"
                    />
                  </label>
                )}
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <RowCell
                  label="הדרכה תוך כדי עבודה"
                  value={form[`${r.key}DuringWork`] ?? ""}
                  onChange={(v) => set(`${r.key}DuringWork`, v)}
                />
                <RowCell
                  label="הדרכה רפלקטיבית"
                  value={form[`${r.key}Reflective`] ?? ""}
                  onChange={(v) => set(`${r.key}Reflective`, v)}
                />
                <RowCell
                  label="משימות אופרטיביות"
                  value={form[`${r.key}Operational`] ?? ""}
                  onChange={(v) => set(`${r.key}Operational`, v)}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Notes */}
        <div className="mt-6">
          <Field label="הערות / דגשים לביקור הבא">
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={4}
              className={inputCls}
              placeholder="אפשר להוסיף הערות חופשיות"
            />
          </Field>
        </div>

        {/* Actions */}
        <div ref={actionsRef} className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={handleShare}
            disabled={busy}
            className="rounded-xl bg-emerald-800 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-800/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "הכנה…" : shareNeedsTap ? "לשיתוף הקובץ בוואטסאפ" : "שיתוף בוואטסאפ"}
          </button>
          <button type="button" onClick={handleEmail} disabled={busy} className={actionCls}>
            שליחה במייל
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={busy}
            className="rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "הכנה…" : "הורדת PDF"}
          </button>
          <button type="button" onClick={handleWord} disabled={busy} className={actionCls}>
            {busy ? "הכנה…" : "הורדת Word"}
          </button>
          <button type="button" onClick={handlePrint} disabled={busy} className={actionCls}>
            הדפסה
          </button>
        </div>
        {emailOpen ? (
          <EmailReportDialog
            form={form}
            buildPdf={(options) => {
              const node = reportRef.current;
              if (!node) throw new Error("הדוח לא מוכן לשליחה");
              return buildReportPdf(node, options);
            }}
            onSent={() => {
              docRef.current?.markDelivered();
              void saveBeforeExport();
            }}
            onClose={() => setEmailOpen(false)}
          />
        ) : null}
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          aria-expanded={showPreview}
          aria-controls="report-text-preview"
          className="mt-3 w-full rounded-xl border border-violet-300 bg-white px-5 py-3 text-base font-bold text-violet-800 transition-colors hover:bg-violet-50"
        >
          {showPreview ? "הסתרת תצוגת טקסט" : "תצוגת טקסט להדפסה"}
        </button>
        <p className="mt-2 text-sm text-slate-600">
          קובץ ה־PDF מופק כתמונה. תצוגת הטקסט מאפשרת לקרוא ולהדפיס את הדוח בלי תלות בקובץ המעוצב.
        </p>
        {busy && (
          <p role="status" className="mt-4 text-center text-sm font-semibold text-slate-700">
            מכינים את הדוח…
          </p>
        )}
        {features?.canSaveHistory ? (
          <ReportSaveStatus
            status={save.status}
            message={save.message}
            missing={save.missing}
            hasName={Boolean(form.kindergartenName.trim())}
            onRetry={() => {
              docRef.current?.flush().catch(() => {
                /* the status shows the result */
              });
            }}
            onLoadLatest={() => void loadLatestVersion()}
            onSaveSeparately={saveAsSeparateReport}
          />
        ) : delivered ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800">
            הדוח הופק והורד בהצלחה
          </p>
        ) : null}
        <p className="mt-8">
          <Link
            href={backHref}
            onClick={leave}
            className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
          >
            {backLabel}
          </Link>
        </p>
      </div>

      {showPreview && (
        <section
          id="report-text-preview"
          className="mt-6 overflow-x-auto rounded-[2rem] border border-slate-200 bg-white p-4 shadow-lg"
          aria-label="תצוגת טקסט של דוח ההדרכה"
          tabIndex={0}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">תצוגת טקסט של הדוח</h2>
            <button
              type="button"
              onClick={handlePrint}
              className="rounded-full border border-violet-300 px-4 py-2 text-sm font-bold text-violet-800 hover:bg-violet-50"
            >
              הדפסה
            </button>
          </div>
          <ReportDocument form={form} brandLogo={brandLogo} />
        </section>
      )}

      <div id="report-print-root" className="hidden print:block">
        {needsHiliReview ? (
          <UnapprovedPrintNote />
        ) : (
          <ReportDocument form={form} brandLogo={brandLogo} />
        )}
      </div>

      {/* Off-screen printable document used to generate the PDF image */}
      <div
        aria-hidden
        style={{
          position: "fixed",
          top: 0,
          right: "-10000px",
          pointerEvents: "none",
        }}
      >
        <ReportDocument ref={reportRef} form={form} brandLogo={brandLogo} />
      </div>
    </div>
  );
}

const actionCls =
  "rounded-xl border border-violet-300 bg-white px-5 py-3.5 text-base font-bold text-violet-800 transition-colors hover:bg-violet-50 disabled:opacity-60";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-800">
        {label} {required && <span aria-hidden="true" className="text-rose-700">*</span>}
        {required && <span className="sr-only"> (חובה)</span>}
      </span>
      {hint && <span className="mb-1.5 block text-xs text-slate-600">{hint}</span>}
      {children}
    </label>
  );
}

function RowCell({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 outline-none sm:text-sm focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
      />
    </label>
  );
}

