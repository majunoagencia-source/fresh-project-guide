import jsPDF from "jspdf";

interface CertificateData {
  studentName: string;
  courseName: string;
  completionDate: string;
  totalHours: number;
}

export function generateCertificatePDF(data: CertificateData) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Background
  doc.setFillColor(255, 253, 250);
  doc.rect(0, 0, w, h, "F");

  // Decorative border
  doc.setDrawColor(233, 30, 99);
  doc.setLineWidth(2);
  doc.rect(10, 10, w - 20, h - 20);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, w - 28, h - 28);

  // Corner flourishes (simple dots)
  doc.setFillColor(233, 30, 99);
  [
    [18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]
  ].forEach(([x, y]) => doc.circle(x, y, 2, "F"));

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(233, 30, 99);
  doc.text("CRIARTE COM PROPÓSITO", w / 2, 35, { align: "center" });

  // Certificate label
  doc.setFontSize(28);
  doc.setTextColor(40, 40, 40);
  doc.text("CERTIFICADO", w / 2, 55, { align: "center" });

  // Subtitle
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(100, 100, 100);
  doc.text("Certificamos que", w / 2, 72, { align: "center" });

  // Student name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(233, 30, 99);
  doc.text(data.studentName, w / 2, 87, { align: "center" });

  // Line under name
  const nameWidth = doc.getTextWidth(data.studentName);
  doc.setDrawColor(233, 30, 99);
  doc.setLineWidth(0.5);
  doc.line(w / 2 - nameWidth / 2 - 10, 90, w / 2 + nameWidth / 2 + 10, 90);

  // Course completion text
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text("concluiu com êxito o curso", w / 2, 102, { align: "center" });

  // Course name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(40, 40, 40);
  doc.text(`"${data.courseName}"`, w / 2, 115, { align: "center" });

  // Details
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(
    `com carga horária de ${data.totalHours} hora${data.totalHours > 1 ? "s" : ""}, concluído em ${data.completionDate}.`,
    w / 2,
    127,
    { align: "center" }
  );

  // Signature line
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.3);
  doc.line(w / 2 - 40, h - 40, w / 2 + 40, h - 40);
  doc.setFontSize(9);
  doc.text("Criarte com Propósito", w / 2, h - 35, { align: "center" });
  doc.text("Plataforma de Ensino", w / 2, h - 30, { align: "center" });

  doc.save(`certificado-${data.courseName.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}
