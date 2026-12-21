"use client";

import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  Search,
  Loader2,
  ExternalLink,
  Flame,
  Plus,
  Pencil,
  X,
  AlertCircle,
} from "lucide-react";

interface StudyNoteItem {
  id: string;
  title: string;
  description?: string | null;
  sub_heading?: string | null;
  unit?: string | null;
  class_level: string;
  subject: string;
  note_type: string;
  page_count?: number;
  is_free: boolean;
  is_recent?: boolean;
  thumbnail_url?: string | null;
  file_path?: string;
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

export default function AdminNotesPage() {
  const [notes, setNotes] = useState<StudyNoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("All");
  const [filterClass, setFilterClass] = useState("All");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<StudyNoteItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("");
  const [classLevel, setClassLevel] = useState<"Class 11" | "Class 12">("Class 11");
  const [subject, setSubject] = useState<"Biology" | "Physics" | "Chemistry">("Biology");
  const [noteCategory, setNoteCategory] = useState<"short" | "paid">("short");
  const [pageCount, setPageCount] = useState("12");
  const [isFree, setIsFree] = useState(true);
  const [isRecent, setIsRecent] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadNotes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/manage-pdf", { cache: "no-store" });
      const json = await res.json();
      if (json.success && Array.isArray(json.pdfs)) {
        const filtered = json.pdfs.filter(
          (p: StudyNoteItem) =>
            p.note_type === "short" || p.note_type === "free" || p.note_type === "paid"
        );
        setNotes(filtered);
      }
    } catch (e: any) {
      showToast("error", e.message || "Failed to load notes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const openAdd = () => {
    setEditingNote(null);
    setTitle("");
    setDescription("");
    setUnit("");
    setClassLevel("Class 11");
    setSubject("Biology");
    setNoteCategory("short");
    setPageCount("12");
    setIsFree(true);
    setIsRecent(false);
    setPdfFile(null);
    setThumbFile(null);
    setUploadStatus("");
    setModalOpen(true);
  };

  const openEdit = (note: StudyNoteItem) => {
    setEditingNote(note);
    setTitle(note.title);
    setDescription(note.description || "");
    setUnit(note.unit || note.sub_heading || "");
    setClassLevel(note.class_level === "Class 12" ? "Class 12" : "Class 11");
    setSubject(
      note.subject === "Physics"
        ? "Physics"
        : note.subject === "Chemistry"
        ? "Chemistry"
        : "Biology"
    );
    setNoteCategory(note.note_type === "paid" ? "paid" : "short");
    setPageCount(String(note.page_count || 12));
    setIsFree(Boolean(note.is_free));
    setIsRecent(Boolean(note.is_recent));
    setPdfFile(null);
    setThumbFile(null);
    setUploadStatus("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!editingNote && !pdfFile) {
      showToast("error", "Please attach a PDF file.");
      return;
    }

    try {
      setSaving(true);
      let filePath = editingNote?.file_path || "";
      let thumbnailUrl = editingNote?.thumbnail_url || "/ncert_root_decoding_3d.png";

      if (thumbFile) {
        setUploadStatus("Uploading thumbnail...");
        const up = await uploadToSignedBucket(thumbFile, "pdf-thumbnails");
        thumbnailUrl = up.publicUrl;
      }

      if (pdfFile) {
        setUploadStatus("Uploading PDF file...");
        const up = await uploadToSignedBucket(pdfFile, "pdf-files");
        filePath = up.path;
      }

      const payloadType = isFree ? "short" : noteCategory;

      if (editingNote) {
        setUploadStatus("Updating note...");
        const res = await fetch("/api/admin/manage-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            id: editingNote.id,
            title: title.trim(),
            description: description.trim(),
            unit: unit.trim() || null,
            subHeading: unit.trim() || null,
            targetSection: payloadType,
            classLevel,
            subject,
            pageCount: Number(pageCount || 12),
            isFree,
            price: isFree ? 0 : 299,
            isRecent,
            thumbnailUrl,
            filePath,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Update failed.");
        showToast("success", "Note updated successfully!");
      } else {
        setUploadStatus("Saving note...");
        const res = await fetch("/api/admin/upload-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            unit: unit.trim() || null,
            subHeading: unit.trim() || null,
            noteType: payloadType,
            targetSection: payloadType,
            classLevel,
            subject,
            pageCount: Number(pageCount || 12),
            isFree,
            price: isFree ? 0 : 299,
            isRecent,
            thumbnailUrl,
            filePath,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Upload failed.");
        showToast("success", "Note uploaded successfully!");
      }

      setModalOpen(false);
      setUploadStatus("");
      await loadNotes();
    } catch (err: any) {
      setUploadStatus("");
      showToast("error", err.message || "Error saving note.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete note "${name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/manage-pdf?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed.");
      showToast("success", "Note deleted.");
      await loadNotes();
    } catch (err: any) {
      showToast("error", err.message);
    }
  };

  const handleToggleRecent = async (note: StudyNoteItem) => {
    try {
      const res = await fetch("/api/admin/manage-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_recent",
          id: note.id,
          currentStatus: Boolean(note.is_recent),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setNotes((prev) =>
          prev.map((n) => (n.id === note.id ? { ...n, is_recent: !note.is_recent } : n))
        );
      }
    } catch (e) {}
  };

  const filteredNotes = notes.filter((n) => {
    if (filterSubject !== "All" && n.subject !== filterSubject) return false;
    if (filterClass !== "All" && n.class_level !== filterClass) return false;
    if (searchQuery.trim() && !n.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6 font-sans">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 border ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#016737] uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" />
            Live Frontend Page: /notes
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Study Notes
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Upload, edit, and manage short notes, mindmaps, and revision PDFs shown on the public Notes page.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-[#016737] hover:bg-[#014d29] text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          Upload Study Note
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="All">All Classes</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
          </select>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="All">All Subjects</option>
            <option value="Biology">Biology</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#016737]" />
            Loading study notes...
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="py-14 text-center space-y-3">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">No study notes uploaded yet.</p>
            <button
              onClick={openAdd}
              className="px-4 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Upload First Note
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="p-3.5">Note Title</th>
                  <th className="p-3.5">Class / Subject</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5">Access</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNotes.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5 font-bold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={n.thumbnail_url || "/ncert_root_decoding_3d.png"}
                          alt=""
                          className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <span className="line-clamp-1">{n.title}</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-slate-600 font-medium">
                      {n.class_level} • {n.subject}
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                        {n.note_type === "short" ? "Short Note" : "Study Note"}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-black text-[10px] ${
                          n.is_free
                            ? "bg-[#8BC43F]/25 text-[#014d29]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {n.is_free ? "FREE" : "PLAN"}
                      </span>
                    </td>
                    <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => handleToggleRecent(n)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          n.is_recent
                            ? "bg-orange-50 border-orange-200 text-orange-600"
                            : "bg-slate-50 border-slate-200 text-slate-500"
                        }`}
                      >
                        <Flame className={`w-3 h-3 ${n.is_recent ? "fill-orange-500" : ""}`} />
                        <span>{n.is_recent ? "Recent" : "Pin"}</span>
                      </button>
                      <button
                        onClick={() => openEdit(n)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <a
                        href={`/secure-reader?pdfId=${encodeURIComponent(n.id)}&title=${encodeURIComponent(n.title)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[#016737] hover:bg-emerald-50 font-bold text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View
                      </a>
                      <button
                        onClick={() => handleDelete(n.id, n.title)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer inline-flex align-middle"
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                {editingNote ? "Edit Study Note" : "Upload Study Note"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Note Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Genetics Mindmap & Short Notes"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#016737]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Class *</label>
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                  >
                    <option value="Class 11">Class 11</option>
                    <option value="Class 12">Class 12</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                  >
                    <option value="Biology">Biology</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Unit / Label</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g. Genetics"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Page Count</label>
                  <input
                    type="number"
                    value={pageCount}
                    onChange={(e) => setPageCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Short Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Quick revision summary..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  PDF File {editingNote ? "(Optional — replace)" : "*"}
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#016737]/10 file:text-[#016737] cursor-pointer"
                  required={!editingNote}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thumbnail Image (Optional • 1200 × 500 px)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#8BC43F]/20 file:text-[#016737] cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="w-4 h-4 rounded text-[#016737]"
                  />
                  Free Access
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRecent}
                    onChange={(e) => setIsRecent(e.target.checked)}
                    className="w-4 h-4 rounded text-orange-600"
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
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#016737] text-white text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {editingNote ? "Save Changes" : "Upload Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
