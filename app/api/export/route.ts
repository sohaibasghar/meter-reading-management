import { auth } from "@/lib/auth/config";
import { getReadingsForExport } from "@/lib/queries";

const COLUMNS = [
  "meter_name",
  "meter_type",
  "billing_month",
  "reading_date",
  "import_peak",
  "import_off_peak",
  "export_peak",
  "export_off_peak",
  "current_reading",
  "notes",
] as const;

function csvCell(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const rows = await getReadingsForExport();
  const lines = [COLUMNS.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.meterName,
        r.meterType,
        r.billingMonth,
        r.readingDate,
        r.importPeak,
        r.importOffPeak,
        r.exportPeak,
        r.exportOffPeak,
        r.currentReading,
        r.notes,
      ]
        .map((c) => csvCell(String(c)))
        .join(","),
    );
  }

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="meter-readings.csv"',
    },
  });
}
