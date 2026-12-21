"use client";

import { useState, useEffect, useCallback } from "react";
import {
  HelpCircle,
  Upload,
  Trash2,
  FileText,
  CheckCircle2,
  Lock,
  Search,
  Loader2,
  ExternalLink,
  Flame,
  Plus,
  Pencil,
  FolderOpen,
  ArrowLeft,
  Dna,
  Atom,
  FlaskConical,
  X,
  AlertCircle,
} from "lucide-react";

interface TopicPDF {
  id: string;
  chapter_id?: string | null;
  title: string;
  sub_heading?: string | null;
  class_level: string;
  subject: string;
  unit?: string | null;
  questions_count?: number;
  page_count?: number;
  is_free: boolean;
  is_recent?: boolean;
  is_active?: boolean;
  note_type?: string;
  thumbnail_url?: string;
  file_path?: string;
  created_at?: string;
}

interface ChapterItem {
  id: string;
  name: string;
  subject: string;
  class_level: string;
  order_index: number;
  is_active: boolean;
  pdfs?: TopicPDF[];
}

async function uploadToSignedBucket(file: File, bucket: "pdf-files" | "pdf-thumbnails") {
  const urlRes = await fetch("/api/admin/create-upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, bucket }),
  });
  const urlJson = await urlRes.json();
  if (!urlRes.ok || !urlJson.success || !urlJson.signedUrl) {
    throw new Error(urlJson.error || `Failed to prepare ${bucket} upload URL.`);
  }
  const putRes = await fetch(urlJson.signedUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || (bucket === "pdf-files" ? "application/pdf" : "image/png") },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Upload to ${bucket} failed (HTTP ${putRes.status}).`);
  }
  return { path: urlJson.path as string, publicUrl: urlJson.publicUrl as string };
}

export default function AdminQuestionsPage() {
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [allPdfs, setAllPdfs] = useState<TopicPDF[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters
  const [selectedClass, setSelectedClass] = useState<"Class 11" | "Class 12">("Class 11");
  const [selectedSubject, setSelectedSubject] = useState<"Biology" | "Physics" | "Chemistry">("Biology");
  const [searchQuery, setSearchQuery] = useState("");

  // Selected chapter to manage its topics
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  // Chapter Form (Add / Edit)
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<ChapterItem | null>(null);
  const [chapterName, setChapterName] = useState("");
  const [chapterOrder, setChapterOrder] = useState("1");
  const [savingChapter, setSavingChapter] = useState(false);

  // Topic PDF Form (Add / Edit)
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<TopicPDF | null>(null);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicSubHeading, setTopicSubHeading] = useState("");
  const [topicQuestionsCount, setTopicQuestionsCount] = useState("250");
  const [topicPageCount, setTopicPageCount] = useState("15");
  const [topicChapterId, setTopicChapterId] = useState<string>("");
  const [topicIsFree, setTopicIsFree] = useState(false);
  const [topicIsRecent, setTopicIsRecent] = useState(false);
  const [topicPdfFile, setTopicPdfFile] = useState<File | null>(null);
  const [topicThumbFile, setTopicThumbFile] = useState<File | null>(null);
  const [savingTopic, setSavingTopic] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/manage-chapter", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setChapters(json.chapters || []);
        setAllPdfs(json.pdfs || []);
      } else {
        showToast("error", json.error || "Failed to load chapters.");
      }
    } catch (e: any) {
      showToast("error", e.message || "Network error loading chapters.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Derived lists
  const filteredChapters = chapters
    .filter((ch) => {
      if (ch.class_level !== selectedClass) return false;
      if ((ch.subject || "Biology").toLowerCase() !== selectedSubject.toLowerCase()) return false;
      if (searchQuery.trim() && !ch.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));

  const activeChapter = chapters.find((ch) => ch.id === activeChapterId) || null;

  const getTopicsForChapter = (chId: string) =>
    allPdfs
      .filter((p) => p.chapter_id === chId && p.note_type !== "annotated_ncert")
      .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));

  const unassignedQuestionPdfs = allPdfs.filter(
    (p) =>
      !p.chapter_id &&
      p.note_type !== "annotated_ncert" &&
      p.note_type !== "short" &&
      (p.note_type === "chapter" ||
        p.title.toLowerCase().includes("question") ||
        p.title.toLowerCase().includes("mcq") ||
        p.title.toLowerCase().includes("problem"))
  );

  // ── CHAPTER CRUD ──
  const openAddChapter = () => {
    setEditingChapter(null);
    setChapterName("");
    setChapterOrder(String(filteredChapters.length + 1));
    setChapterModalOpen(true);
  };

  const openEditChapter = (ch: ChapterItem) => {
    setEditingChapter(ch);
    setChapterName(ch.name);
    setChapterOrder(String(ch.order_index || 1));
    setChapterModalOpen(true);
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterName.trim()) return;
    try {
      setSavingChapter(true);
      const res = await fetch("/api/admin/manage-chapter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_chapter",
          editingChapterId: editingChapter?.id || null,
          name: chapterName.trim(),
          subject: editingChapter?.subject || selectedSubject,
          classLevel: editingChapter?.class_level || selectedClass,
          orderIndex: Number(chapterOrder || 1),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save chapter.");
      }
      showToast("success", editingChapter ? "Chapter updated!" : "Chapter created!");
      setChapterModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast("error", err.message || "Error saving chapter.");
    } finally {
      setSavingChapter(false);
    }
  };

  const handleDeleteChapter = async (ch: ChapterItem) => {
    if (!confirm(`Delete chapter "${ch.name}"? Topics inside will become unassigned (not deleted).`)) return;
    try {
      const res = await fetch("/api/admin/manage-chapter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_chapter", id: ch.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to delete chapter.");
      if (activeChapterId === ch.id) setActiveChapterId(null);
      showToast("success", "Chapter deleted.");
      await loadData();
    } catch (err: any) {
      showToast("error", err.message || "Error deleting chapter.");
    }
  };

  // ── TOPIC PDF CRUD ──
  const openAddTopic = (chapterId?: string) => {
    setEditingTopic(null);
    setTopicTitle("");
    setTopicSubHeading("");
    setTopicQuestionsCount("250");
    setTopicPageCount("15");
    setTopicChapterId(chapterId || activeChapterId || "");
    setTopicIsFree(false);
    setTopicIsRecent(false);
    setTopicPdfFile(null);
    setTopicThumbFile(null);
    setUploadStatus("");
    setTopicModalOpen(true);
  };

  const openEditTopic = (topic: TopicPDF) => {
    setEditingTopic(topic);
    setTopicTitle(topic.title);
    setTopicSubHeading(topic.sub_heading || "");
    setTopicQuestionsCount(String(topic.questions_count || 0));
    setTopicPageCount(String(topic.page_count || 12));
    setTopicChapterId(topic.chapter_id || activeChapterId || "");
    setTopicIsFree(Boolean(topic.is_free));
    setTopicIsRecent(Boolean(topic.is_recent));
    setTopicPdfFile(null);
    setTopicThumbFile(null);
    setUploadStatus("");
    setTopicModalOpen(true);
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) {
      showToast("error", "Please enter a topic name (e.g. Questions, Answers, DPP 1).");
      return;
    }
    if (!editingTopic && !topicPdfFile) {
      showToast("error", "Please select a PDF file for this topic.");
      return;
    }

    try {
      setSavingTopic(true);
      let filePath = editingTopic?.file_path || "";
      let thumbnailUrl = editingTopic?.thumbnail_url || "/question_practice_matrix_3d.png";

      if (topicThumbFile) {
        setUploadStatus("Uploading thumbnail image...");
        const uploadedThumb = await uploadToSignedBucket(topicThumbFile, "pdf-thumbnails");
        thumbnailUrl = uploadedThumb.publicUrl;
      }

      if (topicPdfFile) {
        setUploadStatus("Uploading PDF file (supports large files)...");
        const uploadedPdf = await uploadToSignedBucket(topicPdfFile, "pdf-files");
        filePath = uploadedPdf.path;
      }

      const targetChapter = chapters.find((c) => c.id === topicChapterId);

      if (editingTopic) {
        setUploadStatus("Updating topic in database...");
        const res = await fetch("/api/admin/manage-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            id: editingTopic.id,
            title: topicTitle.trim(),
            subHeading: topicSubHeading.trim() || null,
            chapterId: topicChapterId || null,
            targetSection: "chapter",
            classLevel: targetChapter?.class_level || editingTopic.class_level || selectedClass,
            subject: targetChapter?.subject || editingTopic.subject || selectedSubject,
            unit: targetChapter?.name || editingTopic.unit || null,
            questionsCount: Number(topicQuestionsCount || 0),
            pageCount: Number(topicPageCount || 12),
            isFree: topicIsFree,
            price: topicIsFree ? 0 : 299,
            isRecent: topicIsRecent,
            thumbnailUrl,
            filePath,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Failed to update topic.");
        showToast("success", "Topic updated successfully!");
      } else {
        setUploadStatus("Saving new topic to database...");
        const res = await fetch("/api/admin/upload-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: topicTitle.trim(),
            subHeading: topicSubHeading.trim() || null,
            chapterId: topicChapterId || null,
            noteType: "chapter",
            targetSection: "chapter",
            classLevel: targetChapter?.class_level || selectedClass,
            subject: targetChapter?.subject || selectedSubject,
            unit: targetChapter?.name || `${selectedClass} ${selectedSubject}`,
            questionsCount: Number(topicQuestionsCount || 0),
            pageCount: Number(topicPageCount || 12),
            isFree: topicIsFree,
            price: topicIsFree ? 0 : 299,
            isRecent: topicIsRecent,
            thumbnailUrl,
            filePath,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Failed to create topic.");
        showToast("success", "Topic PDF added to chapter!");
      }

      setTopicModalOpen(false);
      setUploadStatus("");
      await loadData();
    } catch (err: any) {
      setUploadStatus("");
      showToast("error", err.message || "Error saving topic PDF.");
    } finally {
      setSavingTopic(false);
    }
  };

  const handleDeleteTopic = async (id: string, name: string) => {
    if (!confirm(`Delete topic "${name}" permanently?`)) return;
    try {
      const res = await fetch(`/api/admin/manage-pdf?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to delete topic.");
      showToast("success", "Topic deleted.");
      await loadData();
    } catch (err: any) {
      showToast("error", err.message || "Error deleting topic.");
    }
  };

  const handleToggleRecent = async (topic: TopicPDF) => {
    try {
      const res = await fetch("/api/admin/manage-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_recent",
          id: topic.id,
          currentStatus: Boolean(topic.is_recent),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setAllPdfs((prev) =>
          prev.map((p) => (p.id === topic.id ? { ...p, is_recent: !topic.is_recent } : p))
        );
      } else {
        showToast("error", json.error || "Failed to update recent status.");
      }
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  const handleToggleFree = async (topic: TopicPDF) => {
    try {
      const res = await fetch("/api/admin/manage-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_free",
          id: topic.id,
          currentStatus: Boolean(topic.is_free),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setAllPdfs((prev) =>
          prev.map((p) => (p.id === topic.id ? { ...p, is_free: !topic.is_free } : p))
        );
      } else {
        showToast("error", json.error || "Failed to update access.");
      }
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6 font-sans">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 border ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#016737] uppercase tracking-wider mb-1">
            <HelpCircle className="w-4 h-4" />
            Chapters → Topics → PDFs
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Per Topic Questions
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Create chapters, then click any chapter to add custom topics (like <b>Questions</b>, <b>Answer Key</b>, <b>Solutions</b>) with their PDFs.
          </p>
        </div>
      </div>

      {/* ═══ VIEW A: INSIDE A SELECTED CHAPTER (TOPICS MANAGER) ═══ */}
      {activeChapter ? (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                onClick={() => setActiveChapterId(null)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#016737]/10 text-[#016737]">
                    {activeChapter.class_level}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                    {activeChapter.subject}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    Chapter {activeChapter.order_index}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900">{activeChapter.name}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => openEditChapter(activeChapter)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Chapter
              </button>
              <button
                onClick={() => openAddTopic(activeChapter.id)}
                className="px-4 py-2 rounded-xl bg-[#016737] hover:bg-[#014d29] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Topic PDF
              </button>
            </div>
          </div>

          {/* Topics Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#016737]" />
                Topics in this Chapter ({getTopicsForChapter(activeChapter.id).length})
              </h3>
            </div>

            {getTopicsForChapter(activeChapter.id).length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600">No topics added to this chapter yet.</p>
                <p className="text-[11px] text-slate-400">
                  Click &ldquo;Add Topic PDF&rdquo; to add topics like <b>Questions</b>, <b>Answers</b>, or <b>Solutions</b>.
                </p>
                <button
                  onClick={() => openAddTopic(activeChapter.id)}
                  className="px-4 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Topic
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                      <th className="p-3.5">Topic Title</th>
                      <th className="p-3.5">Subtitle / Note</th>
                      <th className="p-3.5">Qs / Pages</th>
                      <th className="p-3.5">Access</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {getTopicsForChapter(activeChapter.id).map((topic) => (
                      <tr key={topic.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5 font-bold text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={topic.thumbnail_url || "/question_practice_matrix_3d.png"}
                              alt=""
                              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <span className="line-clamp-1">{topic.title}</span>
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-500">{topic.sub_heading || "—"}</td>
                        <td className="p-3.5 text-slate-700 font-medium">
                          {topic.questions_count ? `${topic.questions_count} Qs • ` : ""}
                          {topic.page_count || 12} Pgs
                        </td>
                        <td className="p-3.5">
                          <button
                            onClick={() => handleToggleFree(topic)}
                            className={`px-2.5 py-1 rounded-full font-black text-[10px] cursor-pointer transition ${
                              topic.is_free
                                ? "bg-[#8BC43F]/25 text-[#014d29] hover:bg-[#8BC43F]/40"
                                : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                            }`}
                            title="Click to toggle Free / Paid"
                          >
                            {topic.is_free ? "FREE" : "LOCKED (Plan)"}
                          </button>
                        </td>
                        <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleRecent(topic)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              topic.is_recent
                                ? "bg-orange-50 border-orange-200 text-orange-600"
                                : "bg-slate-50 border-slate-200 text-slate-500"
                            }`}
                            title="Pin to Homepage Recent Row"
                          >
                            <Flame className={`w-3 h-3 ${topic.is_recent ? "fill-orange-500" : ""}`} />
                            <span>{topic.is_recent ? "Recent" : "Pin"}</span>
                          </button>
                          <button
                            onClick={() => openEditTopic(topic)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <a
                            href={`/secure-reader?pdfId=${encodeURIComponent(topic.id)}&title=${encodeURIComponent(topic.title)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[#016737] hover:bg-emerald-50 font-bold text-[11px]"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View
                          </a>
                          <button
                            onClick={() => handleDeleteTopic(topic.id, topic.title)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer inline-flex align-middle"
                            title="Delete Topic"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ═══ VIEW B: CHAPTERS LIST ═══ */
        <div className="space-y-6">
          {/* Class & Subject Selector Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Class Toggle */}
              <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
                {(["Class 11", "Class 12"] as const).map((cls) => (
                  <button
                    key={cls}
                    onClick={() => setSelectedClass(cls)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedClass === cls
                        ? "bg-[#016737] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>

              {/* Subject Tabs */}
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { name: "Biology", icon: Dna },
                    { name: "Physics", icon: Atom },
                    { name: "Chemistry", icon: FlaskConical },
                  ] as const
                ).map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    onClick={() => setSelectedSubject(name)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                      selectedSubject === name
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chapters..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                />
              </div>
              <button
                onClick={openAddChapter}
                className="px-4 py-2 rounded-xl bg-[#016737] hover:bg-[#014d29] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Chapter
              </button>
            </div>
          </div>

          {/* Chapters Grid */}
          {loading ? (
            <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#016737]" />
              Loading chapters...
            </div>
          ) : filteredChapters.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 py-14 text-center space-y-3">
              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                No chapters yet for {selectedClass} • {selectedSubject}
              </p>
              <button
                onClick={openAddChapter}
                className="px-4 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Chapter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredChapters.map((ch) => {
                const topics = getTopicsForChapter(ch.id);
                return (
                  <div
                    key={ch.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-[#016737]/50 hover:shadow-md transition-all flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#016737]/10 text-[#016737]">
                          Ch {ch.order_index}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          {topics.length} {topics.length === 1 ? "Topic" : "Topics"}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {ch.name}
                      </h3>
                      {topics.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2.5">
                          {topics.slice(0, 3).map((t) => (
                            <span
                              key={t.id}
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold line-clamp-1"
                            >
                              {t.title}
                            </span>
                          ))}
                          {topics.length > 3 && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-semibold">
                              +{topics.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setActiveChapterId(ch.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#016737] hover:bg-[#014d29] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Manage Topics
                      </button>
                      <button
                        onClick={() => openEditChapter(ch)}
                        className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        title="Edit Chapter"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteChapter(ch)}
                        className="p-2 rounded-xl border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete Chapter"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Unassigned Question PDFs (if any older PDFs exist without chapter_id) */}
          {unassignedQuestionPdfs.length > 0 && (
            <div className="bg-amber-50/60 rounded-2xl border border-amber-200 overflow-hidden">
              <div className="p-4 border-b border-amber-200/70 flex items-center justify-between">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-amber-900">
                    Unassigned Question PDFs ({unassignedQuestionPdfs.length})
                  </h3>
                  <p className="text-[11px] text-amber-700">
                    Click &ldquo;Edit&rdquo; to attach these PDFs inside any Chapter as a Topic.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-amber-200/50">
                    {unassignedQuestionPdfs.map((p) => (
                      <tr key={p.id} className="bg-white/70">
                        <td className="p-3 font-bold text-slate-900">{p.title}</td>
                        <td className="p-3 text-slate-600">
                          {p.class_level} • {p.subject}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            onClick={() => openEditTopic(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#016737] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Edit / Assign Chapter
                          </button>
                          <button
                            onClick={() => handleDeleteTopic(p.id, p.title)}
                            className="p-1 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer inline-flex align-middle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══ MODAL: ADD / EDIT CHAPTER ═══ */}
      {chapterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                {editingChapter ? "Edit Chapter" : `Add Chapter (${selectedClass} • ${selectedSubject})`}
              </h3>
              <button
                onClick={() => setChapterModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveChapter} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chapter Name *
                </label>
                <input
                  type="text"
                  value={chapterName}
                  onChange={(e) => setChapterName(e.target.value)}
                  placeholder="e.g. The Living World"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chapter Number / Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={chapterOrder}
                  onChange={(e) => setChapterOrder(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChapterModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingChapter}
                  className="px-5 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingChapter && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingChapter ? "Save Changes" : "Create Chapter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ MODAL: ADD / EDIT TOPIC PDF ═══ */}
      {topicModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                {editingTopic ? "Edit Topic & PDF" : "Add Topic PDF"}
              </h3>
              <button
                onClick={() => setTopicModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTopic} className="space-y-4">
              {/* Chapter selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chapter *
                </label>
                <select
                  value={topicChapterId}
                  onChange={(e) => setTopicChapterId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#016737]"
                  required
                >
                  <option value="">-- Select Chapter --</option>
                  {chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.class_level} • {ch.subject} — Ch {ch.order_index}: {ch.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Topic Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Topic Name * (e.g. Questions, Answers, Detailed Solutions)
                </label>
                <input
                  type="text"
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  placeholder="e.g. Questions"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                  required
                />
              </div>

              {/* Subtitle */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Short Note / Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={topicSubHeading}
                  onChange={(e) => setTopicSubHeading(e.target.value)}
                  placeholder="e.g. 250 MCQs with Answer Key"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                />
              </div>

              {/* Counts */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Questions Count
                  </label>
                  <input
                    type="number"
                    value={topicQuestionsCount}
                    onChange={(e) => setTopicQuestionsCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Page Count
                  </label>
                  <input
                    type="number"
                    value={topicPageCount}
                    onChange={(e) => setTopicPageCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                  />
                </div>
              </div>

              {/* PDF File Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  PDF File {editingTopic ? "(Optional — upload to replace)" : "*"}
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setTopicPdfFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#016737]/10 file:text-[#016737] hover:file:bg-[#016737]/20 cursor-pointer"
                  required={!editingTopic}
                />
              </div>

              {/* Thumbnail Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thumbnail Image (Optional • 1200 × 500 px)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setTopicThumbFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#8BC43F]/20 file:text-[#016737] cursor-pointer"
                />
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={topicIsFree}
                    onChange={(e) => setTopicIsFree(e.target.checked)}
                    className="w-4 h-4 rounded text-[#016737] cursor-pointer"
                  />
                  Free Access
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={topicIsRecent}
                    onChange={(e) => setTopicIsRecent(e.target.checked)}
                    className="w-4 h-4 rounded text-orange-600 cursor-pointer"
                  />
                  <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                  Show in Homepage Recent
                </label>
              </div>

              {uploadStatus && (
                <p className="text-[11px] font-bold text-[#016737] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {uploadStatus}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTopicModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTopic}
                  className="px-5 py-2 rounded-xl bg-[#016737] hover:bg-[#014d29] text-white text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingTopic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {editingTopic ? "Save Changes" : "Upload Topic PDF"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
