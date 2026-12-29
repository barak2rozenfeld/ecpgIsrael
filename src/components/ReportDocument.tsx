import { forwardRef } from "react";
import { israelToday } from "@/lib/report-dates";
import { REPORT_HEADINGS, REPORT_ROWS, type ReportForm } from "@/lib/report-form";

const ReportDocument = forwardRef<
  HTMLDivElement,
  { form: ReportForm; brandLogo?: string | null }
>(function ReportDocument({ form, brandLogo }, ref) {
  const td: React.CSSProperties = {
    border: "1px solid #cbd5e1",
    padding: "10px",
    whiteSpace: "pre-wrap",
    // The PDF renderer understands "break-word" only, not "anywhere".
    overflowWrap: "break-word",
    fontSize: "12px",
    lineHeight: 1.6,
    color: "#1f2937",
    verticalAlign: "top",
  };
  const th: React.CSSProperties = {
    border: "1px solid #cbd5e1",
    padding: "12px",
    textAlign: "center",
    fontWeight: 700,
    color: "#ffffff",
    fontSize: "12px",
  };
  return (
    <div
      ref={ref}
      style={{
        width: "800px",
        background: "#ffffff",
        padding: "40px",
        fontFamily: "Arial, Helvetica, sans-serif",
        direction: "rtl",
        textAlign: "right",
        color: "#1f2937",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: "26px" }}>
        {brandLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brandLogo}
            alt=""
            style={{
              display: "block",
              maxHeight: "72px",
              maxWidth: "220px",
              margin: "0 auto 12px",
              objectFit: "contain",
            }}
          />
        ) : null}
        <div style={{ fontSize: "28px", fontWeight: 700, color: "#6d28d9" }}>
          דוח הדרכה במעון
        </div>
        <div style={{ fontSize: "15px", color: "#475569", marginTop: "4px" }}>
          הופק מטופס התיעוד
        </div>
      </div>

      <div
        style={{
          marginBottom: "22px",
          fontSize: "14px",
          lineHeight: 1.8,
          background: "#f8fafc",
          padding: "20px",
          borderRadius: "8px",
          border: "1px solid #e2e8f0",
        }}
      >
        <LineItem label="שם המעון" value={form.kindergartenName} />
        {form.kindergartenAddress?.trim() ? (
          <LineItem label="כתובת" value={form.kindergartenAddress} />
        ) : null}
        <LineItem label="סמל מעון" value={form.kindergartenSymbol} />
        <LineItem label="רשות" value={form.authority} />
        <LineItem label="תאריך" value={form.reportDate} />
        <LineItem label="שם המדריכה או המדריך" value={form.instructorName} />
      </div>

      <table
        style={{
          width: "100%",
          tableLayout: "fixed",
          borderCollapse: "collapse",
          marginTop: "10px",
        }}
      >
        <colgroup>
          <col style={{ width: "19%" }} />
          <col style={{ width: "27%" }} />
          <col style={{ width: "27%" }} />
          <col style={{ width: "27%" }} />
        </colgroup>
        <thead>
          <tr style={{ background: "#6d28d9" }}>
            {REPORT_HEADINGS.map((heading) => (
              <th key={heading} scope="col" style={th}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {REPORT_ROWS.map((row) => (
            <tr key={row.key} style={{ background: row.bg }}>
              <td style={{ ...td, fontWeight: 700 }}>
                <div style={{ color: row.color }}>{row.label}</div>
                {row.staff ? (
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#334155",
                      fontWeight: 400,
                      marginTop: "8px",
                      overflowWrap: "break-word",
                    }}
                  >
                    <strong>צוות:</strong>
                    {form[`${row.key}Staff`] ? (
                      <div style={{ whiteSpace: "pre-wrap" }}>{form[`${row.key}Staff`]}</div>
                    ) : (
                      // Room to write the names by hand on a printed page.
                      <div style={{ height: "18px", borderBottom: "1px dotted #64748b" }} />
                    )}
                  </div>
                ) : null}
              </td>
              <td style={td}>{form[`${row.key}DuringWork`]}</td>
              <td style={td}>{form[`${row.key}Reflective`]}</td>
              <td style={td}>{form[`${row.key}Operational`]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {form.notes ? (
        <div
          style={{
            marginTop: "22px",
            background: "#fffbeb",
            padding: "20px",
            borderRadius: "8px",
            borderRight: "4px solid #f59e0b",
          }}
        >
          <div
            style={{
              fontSize: "16px",
              fontWeight: 700,
              color: "#92400e",
              marginBottom: "10px",
            }}
          >
            הערות / דגשים לביקור הבא:
          </div>
          <div
            style={{
              fontSize: "13px",
              lineHeight: 1.8,
              whiteSpace: "pre-wrap",
              overflowWrap: "break-word",
              color: "#451a03",
            }}
          >
            {form.notes}
          </div>
        </div>
      ) : null}

      <div
        style={{
          marginTop: "36px",
          textAlign: "center",
          fontSize: "11px",
          color: "#475569",
          borderTop: "1px solid #e2e8f0",
          paddingTop: "18px",
        }}
      >
        נוצר מטופס התיעוד · {form.reportDate || israelToday()}
      </div>
    </div>
  );
});

function LineItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ margin: "8px 0", overflowWrap: "break-word" }}>
      <strong style={{ color: "#5b21b6" }}>{label}:</strong> {value}
    </div>
  );
}

/** Printed instead of the report while text from Hili was not approved. */
export function UnapprovedPrintNote() {
  return (
    <p style={{ padding: "40px", fontSize: "16px", textAlign: "right" }}>
      הדוח כולל טקסט שהילי מילאה ועדיין לא אושר. לפני הדפסה צריך לבדוק אותו ולאשר בטופס.
    </p>
  );
}

export default ReportDocument;
