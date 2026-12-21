import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function sanitizeNoteType(noteType?: string | null): string {
  if (!noteType) return "paid";
  if (noteType === "questions") return "chapter";
  if (noteType === "pyp") return "test";
  const allowed = ["paid", "free", "short", "chapter", "test", "annotated_ncert"];
  return allowed.includes(noteType) ? noteType : "paid";
}

export async function GET() {
  try {
    const supabaseAdmin = createAdminClient();
    const { data, error } = await supabaseAdmin
      .from("pdfs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, pdfs: data || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, id, currentStatus } = body;
    const supabaseAdmin = createAdminClient();

    if (action === "update") {
      const {
        id: pdfId,
        title,
        description,
        targetSection,
        noteType,
        classLevel,
        subject,
        chapterId,
        subHeading,
        unit,
        yearsCovered,
        highlightText,
        price,
        pageCount,
        questionsCount,
        durationMinutes,
        totalMarks,
        isFree,
        isRecent,
        isActive,
        thumbnailUrl,
        filePath,
      } = body;

      if (!pdfId) {
        return NextResponse.json({ success: false, error: "PDF ID is required for update." }, { status: 400 });
      }

      const rawType = targetSection || noteType || "paid";
      const safeNoteType = sanitizeNoteType(rawType);

      const isFreeCalc =
        isFree !== undefined
          ? Boolean(isFree)
          : rawType === "short" ||
            rawType === "free" ||
            (rawType === "test" && (Number(price) === 0 || !price));

      const updatePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (title !== undefined) updatePayload.title = String(title).trim();
      if (description !== undefined) updatePayload.description = String(description || "");
      if (targetSection !== undefined || noteType !== undefined) updatePayload.note_type = safeNoteType;
      if (classLevel !== undefined) updatePayload.class_level = classLevel;
      if (subject !== undefined) updatePayload.subject = subject || "Biology";
      if (isFree !== undefined || targetSection !== undefined || noteType !== undefined || price !== undefined) {
        updatePayload.is_free = isFreeCalc;
        updatePayload.price = isFreeCalc ? 0 : Number(price || 0);
      }
      if (pageCount !== undefined) updatePayload.page_count = Number(pageCount || 12);
      if (questionsCount !== undefined) updatePayload.questions_count = Number(questionsCount || 0);
      if (durationMinutes !== undefined) updatePayload.duration_minutes = Number(durationMinutes || 45);
      if (totalMarks !== undefined) updatePayload.total_marks = Number(totalMarks || 180);
      if (isRecent !== undefined) updatePayload.is_recent = Boolean(isRecent);
      if (chapterId !== undefined) updatePayload.chapter_id = chapterId || null;
      if (subHeading !== undefined) updatePayload.sub_heading = subHeading || null;
      if (unit !== undefined) updatePayload.unit = unit || null;
      if (yearsCovered !== undefined) updatePayload.years_covered = yearsCovered || null;
      if (highlightText !== undefined) updatePayload.highlight_text = highlightText || null;
      if (isActive !== undefined) updatePayload.is_active = Boolean(isActive);
      if (thumbnailUrl) updatePayload.thumbnail_url = thumbnailUrl;
      if (filePath) updatePayload.file_path = filePath;

      const { data, error } = await supabaseAdmin
        .from("pdfs")
        .update(updatePayload)
        .eq("id", pdfId)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, pdf: data });
    }

    if (action === "toggle_recent") {
      if (!id) return NextResponse.json({ success: false, error: "PDF ID is required." }, { status: 400 });
      const { data, error } = await supabaseAdmin
        .from("pdfs")
        .update({ is_recent: !currentStatus, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, pdf: data });
    }

    if (action === "toggle_free") {
      if (!id) return NextResponse.json({ success: false, error: "PDF ID is required." }, { status: 400 });
      const nextFree = !currentStatus;
      const { data, error } = await supabaseAdmin
        .from("pdfs")
        .update({ is_free: nextFree, price: nextFree ? 0 : undefined, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, pdf: data });
    }

    if (action === "toggle_active") {
      if (!id) return NextResponse.json({ success: false, error: "PDF ID is required." }, { status: 400 });
      const { data, error } = await supabaseAdmin
        .from("pdfs")
        .update({ is_active: !currentStatus, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, pdf: data });
    }

    if (action === "delete") {
      if (!id) return NextResponse.json({ success: false, error: "PDF ID is required." }, { status: 400 });
      const { error } = await supabaseAdmin.from("pdfs").delete().eq("id", id);
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Missing id parameter" }, { status: 400 });
    }

    const supabaseAdmin = createAdminClient();
    const { error } = await supabaseAdmin.from("pdfs").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to delete PDF" }, { status: 500 });
  }
}
