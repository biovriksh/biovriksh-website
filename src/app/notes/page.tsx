"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import { motion } from "framer-motion";
import {
  FileText,
  Search,
  Lock,
  BookOpen,
  Dna,
  Atom,
  FlaskConical,
  Loader2,
} from "lucide-react";

interface StudyNoteItem {
  id: string;
  title: string;
  description?: string | null;
  sub_heading?: string | null;
  unit?: string | null;
  subject: string;
  class_level: string;
  note_type: string;
  page_count?: number;
  is_free: boolean;
  thumbnail_url?: string | null;
}

function getDefaultThumb(subject: string) {
  if (subject === "Physics") return "/neet_biology_study_desk.png";
  if (subject === "Chemistry") return "/intro_biology_ecosystem.png";
  return "/ncert_root_decoding_3d.png";
}

function NotesPageContent() {
  const searchParams = useSearchParams();
  const initialSubjectParam = searchParams.get("subject");
  const initialSubject: "Biology" | "Physics" | "Chemistry" =
    initialSubjectParam === "Physics"
      ? "Physics"
      : initialSubjectParam === "Chemistry"
      ? "Chemistry"
      : "Biology";

  const [selectedClass, setSelectedClass] = useState<"Class 11" | "Class 12">("Class 11");
  const [selectedSubject, setSelectedSubject] = useState<"Biology" | "Physics" | "Chemistry">(initialSubject);
  const [searchQuery, setSearchQuery] = useState("");
  const [notes, setNotes] = useState<StudyNoteItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNotes() {
      try {
        setLoading(true);
        const res = await fetch("/api/public/pdfs");
        const json = await res.json();
        if (json.success && Array.isArray(json.pdfs)) {
          // Include Study Notes: short, free, or paid (exclude questions/chapters, annotated_ncert, tests, pyps)
          const studyNotes = json.pdfs.filter(
            (p: StudyNoteItem) =>
              p.note_type === "short" ||
              p.note_type === "free" ||
              p.note_type === "paid"
          );
          setNotes(studyNotes);
        }
      } catch (err) {
        console.error("Failed to fetch study notes:", err);
      } finally {
        setLoading(false);
      }
    }
    loadNotes();
  }, []);

  const filteredNotes = notes.filter((note) => {
    if (note.class_level !== selectedClass) return false;
    if ((note.subject || "Biology").toLowerCase() !== selectedSubject.toLowerCase()) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        note.title.toLowerCase().includes(q) ||
        (note.unit && note.unit.toLowerCase().includes(q)) ||
        (note.sub_heading && note.sub_heading.toLowerCase().includes(q)) ||
        (note.description && note.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const getSubjectIcon = (sub: string) => {
    if (sub === "Biology") return <Dna className="w-4 h-4 text-emerald-600" />;
    if (sub === "Physics") return <Atom className="w-4 h-4 text-violet-600" />;
    return <FlaskConical className="w-4 h-4 text-blue-600" />;
  };

  return (
    <div className="min-h-screen bg-[#FDFEFD] text-[#2B2F2C] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-36 pb-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* ═══ CLEAN COMPACT HEADING ═══ */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h1 className="text-3xl sm:text-4xl font-black text-[#111827] tracking-tight leading-tight mb-2">
              Study Notes
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm">
              Chapter-wise short notes, mindmaps &amp; revision PDFs for Biology, Physics &amp; Chemistry.
            </p>
          </div>

          {/* ═══ FILTER BAR ═══ */}
          <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-xs mb-8 space-y-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  Select Class:
                </span>
                <div className="flex items-center p-1 rounded-xl bg-gray-100 border border-gray-200/80">
                  {(["Class 11", "Class 12"] as const).map((cls) => (
                    <button
                      key={cls}
                      onClick={() => setSelectedClass(cls)}
                      className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        selectedClass === cls
                          ? "bg-[#016737] text-white shadow-xs font-black"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#016737] bg-gray-50/50"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider shrink-0 mr-1">
                Subject:
              </span>
              {(["Biology", "Physics", "Chemistry"] as const).map((sub) => (
                <button
                  key={sub}
                  onClick={() => setSelectedSubject(sub)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all border shrink-0 cursor-pointer ${
                    selectedSubject === sub
                      ? "bg-gray-900 text-white border-gray-900 shadow-sm"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {getSubjectIcon(sub)}
                  <span>{sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ═══ NOTES GRID ═══ */}
          <div className="flex items-center justify-between mb-5 px-1">
            <h2 className="text-lg sm:text-xl font-black text-[#016737]">
              {selectedClass} • {selectedSubject} Notes ({filteredNotes.length})
            </h2>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs font-bold text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#016737]" />
              Loading study notes...
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-gray-200">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-gray-800">No notes uploaded yet</h3>
              <p className="text-xs text-gray-500 mt-1">
                Notes for {selectedClass} {selectedSubject} will appear here once uploaded.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredNotes.map((note, idx) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.03 }}
                  className="bg-white rounded-2xl border border-gray-200/90 shadow-xs hover:shadow-md hover:border-[#016737]/40 transition-all overflow-hidden flex flex-col justify-between group"
                >
                  {/* Thumbnail Banner (1200 x 500 px recommended) */}
                  <div className="h-28 sm:h-32 w-full relative overflow-hidden bg-gray-100 shrink-0">
                    <img
                      src={note.thumbnail_url || getDefaultThumb(note.subject)}
                      alt={note.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                    <div className="absolute top-2.5 left-2.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white">
                        {note.note_type === "short" ? "Short Note" : "Study Note"}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      {note.is_free ? (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#8BC43F] text-[#014d29]">
                          Free
                        </span>
                      ) : (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-black/70 text-amber-300 flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Plan
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-2 right-2.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 text-white/95 flex items-center gap-1">
                        <FileText className="w-3 h-3 text-[#8BC43F]" />
                        {note.page_count || 12} Pgs
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-4">
                    <div>
                      {(note.unit || note.sub_heading) && (
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider line-clamp-1">
                          {note.unit || note.sub_heading}
                        </span>
                      )}
                      <h3 className="text-base font-bold text-gray-900 leading-snug line-clamp-2 mt-0.5 group-hover:text-[#016737] transition-colors">
                        {note.title}
                      </h3>
                      {note.description && (
                        <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
                          {note.description}
                        </p>
                      )}
                    </div>

                    {note.is_free ? (
                      <a
                        href={`/secure-reader?pdfId=${encodeURIComponent(note.id)}&title=${encodeURIComponent(note.title)}&subject=${encodeURIComponent(note.subject)}`}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#016737] hover:bg-[#014d29] text-white flex items-center justify-center gap-2 transition shadow-xs"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Read Free Note ↗</span>
                      </a>
                    ) : (
                      <a
                        href="/#pricing"
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gray-900 hover:bg-black text-white flex items-center justify-center gap-1.5 transition"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#8BC43F]" />
                        <span>Unlock with Plan</span>
                      </a>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
      <WhatsAppButton />
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white text-[#016737] font-bold text-sm">
          Loading Notes...
        </div>
      }
    >
      <NotesPageContent />
    </Suspense>
  );
}
