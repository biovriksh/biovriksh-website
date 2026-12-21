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
  Dna,
  Atom,
  FlaskConical,
  ArrowLeft,
  FolderOpen,
  BookOpen,
  ChevronRight,
  Loader2,
} from "lucide-react";

interface TopicPDF {
  id: string;
  chapter_id?: string | null;
  title: string;
  sub_heading?: string | null;
  class_level: string;
  subject: string;
  questions_count?: number;
  page_count?: number;
  is_free: boolean;
  thumbnail_url?: string | null;
}

interface ChapterGroup {
  id: string;
  name: string;
  subject: string;
  class_level: string;
  order_index: number;
  topics: TopicPDF[];
  isDefaultFallback?: boolean;
}

// Fallback syllabus only shown if Supabase has 0 chapters for a class/subject
const fallbackChapters: ChapterGroup[] = [
  {
    id: "fallback-bio-11-1",
    name: "The Living World",
    subject: "Biology",
    class_level: "Class 11",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-bio-11-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 11",
        subject: "Biology",
        questions_count: 250,
        page_count: 14,
        is_free: true,
      },
      {
        id: "fallback-bio-11-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Step-by-step explanations",
        class_level: "Class 11",
        subject: "Biology",
        questions_count: 250,
        page_count: 12,
        is_free: true,
      },
    ],
  },
  {
    id: "fallback-bio-12-1",
    name: "Sexual Reproduction in Flowering Plants",
    subject: "Biology",
    class_level: "Class 12",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-bio-12-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 12",
        subject: "Biology",
        questions_count: 250,
        page_count: 18,
        is_free: true,
      },
      {
        id: "fallback-bio-12-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Step-by-step explanations",
        class_level: "Class 12",
        subject: "Biology",
        questions_count: 250,
        page_count: 16,
        is_free: true,
      },
    ],
  },
  {
    id: "fallback-phy-11-1",
    name: "Units and Measurements",
    subject: "Physics",
    class_level: "Class 11",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-phy-11-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 11",
        subject: "Physics",
        questions_count: 250,
        page_count: 12,
        is_free: true,
      },
      {
        id: "fallback-phy-11-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Detailed numerical solutions",
        class_level: "Class 11",
        subject: "Physics",
        questions_count: 250,
        page_count: 14,
        is_free: true,
      },
    ],
  },
  {
    id: "fallback-phy-12-1",
    name: "Electric Charges and Fields",
    subject: "Physics",
    class_level: "Class 12",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-phy-12-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 12",
        subject: "Physics",
        questions_count: 250,
        page_count: 18,
        is_free: true,
      },
      {
        id: "fallback-phy-12-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Detailed numerical solutions",
        class_level: "Class 12",
        subject: "Physics",
        questions_count: 250,
        page_count: 16,
        is_free: true,
      },
    ],
  },
  {
    id: "fallback-chem-11-1",
    name: "Some Basic Concepts of Chemistry",
    subject: "Chemistry",
    class_level: "Class 11",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-chem-11-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 11",
        subject: "Chemistry",
        questions_count: 250,
        page_count: 14,
        is_free: true,
      },
      {
        id: "fallback-chem-11-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Step-by-step mole concept solutions",
        class_level: "Class 11",
        subject: "Chemistry",
        questions_count: 250,
        page_count: 12,
        is_free: true,
      },
    ],
  },
  {
    id: "fallback-chem-12-1",
    name: "Solutions",
    subject: "Chemistry",
    class_level: "Class 12",
    order_index: 1,
    isDefaultFallback: true,
    topics: [
      {
        id: "fallback-chem-12-1-q",
        title: "Questions",
        sub_heading: "Chapter 1 • 250 Practice MCQs",
        class_level: "Class 12",
        subject: "Chemistry",
        questions_count: 250,
        page_count: 16,
        is_free: true,
      },
      {
        id: "fallback-chem-12-1-a",
        title: "Answer Key & Solutions",
        sub_heading: "Detailed solutions & formulas",
        class_level: "Class 12",
        subject: "Chemistry",
        questions_count: 250,
        page_count: 14,
        is_free: true,
      },
    ],
  },
];

function getDefaultThumb(subject: string) {
  if (subject === "Physics") return "/neet_biology_study_desk.png";
  if (subject === "Chemistry") return "/intro_biology_ecosystem.png";
  return "/question_practice_matrix_3d.png";
}

function QuestionsPageContent() {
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
  const [loading, setLoading] = useState(true);
  const [dbChapters, setDbChapters] = useState<ChapterGroup[]>([]);
  const [unassignedPdfs, setUnassignedPdfs] = useState<TopicPDF[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<ChapterGroup | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await fetch("/api/public/questions");
        const json = await res.json();
        if (json.success) {
          setDbChapters(json.chapters || []);
          const unassigned = (json.pdfs || []).filter(
            (p: any) =>
              !p.chapter_id &&
              p.note_type !== "annotated_ncert" &&
              (p.note_type === "chapter" ||
                p.title?.toLowerCase().includes("question") ||
                p.title?.toLowerCase().includes("mcq"))
          );
          setUnassignedPdfs(unassigned);
        }
      } catch (e) {
        console.error("Failed to fetch questions:", e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Build chapter list for active Class & Subject
  const liveForFilter = dbChapters.filter(
    (ch) =>
      ch.class_level === selectedClass &&
      (ch.subject || "Biology").toLowerCase() === selectedSubject.toLowerCase()
  );

  // Merge any unassigned PDFs matching this class/subject as auto-grouped fallback cards if DB chapters empty
  const matchingUnassigned = unassignedPdfs.filter(
    (p) =>
      p.class_level === selectedClass &&
      (p.subject || "Biology").toLowerCase() === selectedSubject.toLowerCase()
  );

  const sourceChapters: ChapterGroup[] =
    liveForFilter.length > 0
      ? liveForFilter
      : matchingUnassigned.length > 0
      ? matchingUnassigned.map((p, idx) => ({
          id: `unassigned-${p.id}`,
          name: p.title,
          subject: p.subject,
          class_level: p.class_level,
          order_index: idx + 1,
          topics: [
            {
              id: p.id,
              title: p.sub_heading || "Questions",
              sub_heading: p.title,
              class_level: p.class_level,
              subject: p.subject,
              questions_count: p.questions_count,
              page_count: p.page_count,
              is_free: p.is_free,
              thumbnail_url: p.thumbnail_url,
            },
          ],
        }))
      : fallbackChapters.filter(
          (ch) => ch.class_level === selectedClass && ch.subject === selectedSubject
        );

  const filteredChapters = sourceChapters.filter((ch) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      ch.name.toLowerCase().includes(q) ||
      ch.topics.some((t) => t.title.toLowerCase().includes(q))
    );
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
              Per Topic Questions
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm">
              Select a chapter to explore its topics and practice PDFs.
            </p>
          </div>

          {/* ═══ VIEW 1: SELECTED CHAPTER → TOPICS & PDFs ═══ */}
          {selectedChapter ? (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => setSelectedChapter(null)}
                    className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Chapters</span>
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#016737]/10 text-[#016737]">
                        {selectedChapter.class_level} • {selectedChapter.subject}
                      </span>
                      <span className="text-[11px] font-bold text-gray-400">
                        Chapter {selectedChapter.order_index}
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#111827] leading-tight">
                      {selectedChapter.name}
                    </h2>
                  </div>
                </div>

                <span className="text-xs font-bold text-gray-500 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl self-start sm:self-center">
                  {selectedChapter.topics.length}{" "}
                  {selectedChapter.topics.length === 1 ? "Topic" : "Topics"}
                </span>
              </div>

              {selectedChapter.topics.length === 0 ? (
                <div className="bg-white rounded-3xl border border-gray-200 py-16 text-center space-y-2">
                  <FolderOpen className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-sm font-bold text-gray-700">
                    Topics for this chapter are coming soon!
                  </p>
                  <button
                    onClick={() => setSelectedChapter(null)}
                    className="mt-2 px-4 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold cursor-pointer"
                  >
                    ← Back to Chapters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {selectedChapter.topics.map((topic, idx) => {
                    const thumb = topic.thumbnail_url || getDefaultThumb(selectedChapter.subject);
                    const readerHref = topic.id.startsWith("fallback-")
                      ? `/secure-reader?title=${encodeURIComponent(selectedChapter.name)}&subject=${encodeURIComponent(selectedChapter.subject)}`
                      : `/secure-reader?pdfId=${encodeURIComponent(topic.id)}&title=${encodeURIComponent(topic.title)}&subject=${encodeURIComponent(selectedChapter.subject)}`;

                    return (
                      <motion.div
                        key={topic.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: idx * 0.04 }}
                        className="bg-white rounded-2xl border border-gray-200/90 shadow-xs hover:shadow-md hover:border-[#016737]/40 transition-all overflow-hidden flex flex-col justify-between group"
                      >
                        <div className="h-28 sm:h-32 w-full relative overflow-hidden bg-gray-100 shrink-0">
                          <img
                            src={thumb}
                            alt={topic.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                          <div className="absolute top-2.5 left-2.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white">
                              Topic {idx + 1}
                            </span>
                          </div>
                          <div className="absolute top-2.5 right-2.5">
                            {topic.is_free ? (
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
                        </div>

                        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-4">
                          <div>
                            <h3 className="text-base font-bold text-gray-900 leading-snug group-hover:text-[#016737] transition-colors">
                              {topic.title}
                            </h3>
                            {topic.sub_heading && (
                              <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                                {topic.sub_heading}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-3 text-[11px] font-medium text-gray-500">
                              {topic.questions_count ? (
                                <span className="text-[#016737] font-bold">
                                  {topic.questions_count} Qs
                                </span>
                              ) : null}
                              {topic.questions_count && topic.page_count ? <span>•</span> : null}
                              <span>{topic.page_count || 12} Pages PDF</span>
                            </div>
                          </div>

                          {topic.is_free ? (
                            <a
                              href={readerHref}
                              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#016737] hover:bg-[#014d29] text-white flex items-center justify-center gap-2 transition shadow-xs"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Read Free PDF ↗</span>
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
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ═══ VIEW 2: CHAPTERS DIRECTORY ═══ */
            <>
              {/* Filter Bar */}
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
                      placeholder="Search chapters or topics..."
                      className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#016737] bg-gray-50/50"
                    />
                  </div>
                </div>

                {/* Subject Selector */}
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

              <div className="flex items-center justify-between mb-5 px-1">
                <h2 className="text-lg sm:text-xl font-black text-[#016737]">
                  {selectedClass} • {selectedSubject} Chapters ({filteredChapters.length})
                </h2>
                <span className="text-xs text-gray-500">Click any chapter to view its topics</span>
              </div>

              {loading ? (
                <div className="py-16 text-center text-xs font-bold text-gray-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#016737]" />
                  Loading chapters...
                </div>
              ) : filteredChapters.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-gray-200">
                  <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-gray-800">No chapters found</h3>
                  <p className="text-xs text-gray-500 mt-1">Try resetting your search query.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredChapters.map((ch, idx) => {
                    const hasFreeTopic = ch.topics.some((t) => t.is_free);
                    const coverThumb =
                      ch.topics.find((t) => t.thumbnail_url)?.thumbnail_url ||
                      getDefaultThumb(ch.subject);

                    return (
                      <motion.button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setSelectedChapter(ch);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: idx * 0.03 }}
                        className="text-left bg-white rounded-2xl border border-gray-200/90 shadow-xs hover:shadow-md hover:border-[#016737]/50 transition-all duration-300 overflow-hidden flex flex-col justify-between group cursor-pointer"
                      >
                        {/* Thumbnail Banner */}
                        <div className="h-28 sm:h-32 w-full relative overflow-hidden bg-gradient-to-br from-[#016737]/10 via-[#8BC43F]/15 to-emerald-100 shrink-0">
                          <img
                            src={coverThumb}
                            alt={ch.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                          <div className="absolute top-2.5 left-2.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white border border-white/20">
                              Ch {ch.order_index}
                            </span>
                          </div>
                          {hasFreeTopic && (
                            <div className="absolute top-2.5 right-2.5">
                              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#8BC43F] text-[#014d29]">
                                Free Inside
                              </span>
                            </div>
                          )}
                          <div className="absolute bottom-2 right-2.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white/95 flex items-center gap-1">
                              <FolderOpen className="w-3 h-3 text-[#8BC43F]" />
                              {ch.topics.length} {ch.topics.length === 1 ? "Topic" : "Topics"}
                            </span>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 w-full gap-3">
                          <div>
                            <h3 className="text-base font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-[#016737] transition-colors">
                              {ch.name}
                            </h3>
                            {ch.topics.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2.5">
                                {ch.topics.slice(0, 3).map((t) => (
                                  <span
                                    key={t.id}
                                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 line-clamp-1"
                                  >
                                    {t.title}
                                  </span>
                                ))}
                                {ch.topics.length > 3 && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-500">
                                    +{ch.topics.length - 3} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-[#016737]">
                            <span>Open Topics</span>
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
      <WhatsAppButton />
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white text-[#016737] font-bold text-sm">
          Loading Questions...
        </div>
      }
    >
      <QuestionsPageContent />
    </Suspense>
  );
}
