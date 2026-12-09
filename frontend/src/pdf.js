import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

export function downloadReportPdf({ interview, questions, strengths, weakTopics, answeredCount }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const margin = 40;
  let y = margin;

  doc.setFontSize(18);
  doc.text('Interview Report', margin, y);
  y += 22;

  doc.setFontSize(11);
  const exp = interview.experience === 'fresher' ? 'Fresher' : `${interview.experience} years`;
  doc.text(`${interview.role}  |  ${interview.language}  |  ${exp}`, margin, y);
  y += 16;
  doc.text(
    `Technical: ${interview.overallScore ?? '-'} / 10   Communication: ${interview.overallCommunication ?? '-'} / 10   ` +
      `(${answeredCount}/${interview.totalQuestions} answered)`,
    margin,
    y
  );
  y += 16;
  const fmt = (list) => (list.length ? list.map((t) => `${t.topic} (${t.averageScore})`).join(', ') : 'None');
  doc.text(doc.splitTextToSize(`Strengths: ${fmt(strengths)}`, 760), margin, y);
  y += 16;
  doc.text(doc.splitTextToSize(`Weak topics: ${fmt(weakTopics)}`, 760), margin, y);
  y += 12;

  autoTable(doc, {
    startY: y + 8,
    margin: { left: margin, right: margin },
    head: [['#', 'Question', 'Your Answer', 'Technical', 'Comm.', 'Remark', 'Ideal Answer']],
    body: questions.map((q) => {
      const outOf10 = (s) => (s === null || s === undefined ? '-' : `${s}/10`);
      const remark = [q.remark, q.communicationRemark && `Communication: ${q.communicationRemark}`]
        .filter(Boolean)
        .join('\n\n');
      return [
        q.orderNo,
        q.question,
        q.answer ?? 'Not answered',
        outOf10(q.score),
        outOf10(q.communicationScore),
        remark,
        q.idealAnswer ?? '',
      ];
    }),
    styles: { fontSize: 8, cellPadding: 4, valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: [37, 99, 235] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 140 },
      2: { cellWidth: 160 },
      3: { cellWidth: 48, halign: 'center' },
      4: { cellWidth: 40, halign: 'center' },
      5: { cellWidth: 170 },
      6: { cellWidth: 'auto' },
    },
  });

  doc.save(`interview-report-${interview.id}.pdf`);
}
