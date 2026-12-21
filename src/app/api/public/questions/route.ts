import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const isFresh = searchParams.get("fresh") === "1";

    const supabaseAdmin = createAdminClient();

    const [chaptersRes, pdfsRes] = await Promise.all([
      supabaseAdmin
        .from("chapters")
        .select("*")
        .eq("is_active", true)
        .order("order_index", { ascending: true })
        .order("created_at", { ascending: true }),
      supabaseAdmin
        .from("pdfs")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: true }),
    ]);

    if (chaptersRes.error) {
      return NextResponse.json({ success: false, error: chaptersRes.error.message }, { status: 500 });
    }

    const chapters = chaptersRes.data || [];
    const pdfs = pdfsRes.data || [];

    // Group topic PDFs inside each chapter using chapter_id
    // (Include any non-annotated_ncert pdf attached to a chapter)
    const grouped = chapters.map((ch) => ({
      ...ch,
      topics: pdfs.filter(
        (p) => p.chapter_id === ch.id && p.note_type !== "annotated_ncert"
      ),
    }));

    return NextResponse.json(
      { success: true, chapters: grouped, pdfs },
      {
        headers: {
          "Cache-Control": isFresh
            ? "no-store, no-cache, must-revalidate"
            : "public, s-maxage=20, stale-while-revalidate=40",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
