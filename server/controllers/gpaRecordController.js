const PDFDocument = require("pdfkit");
const {
  GpaRecord,
  Student,
  User,
  AcademicTerm,
  Program,
  Department,
} = require("../models");
const {
  buildGpaDetail,
  buildStudentGpaHistory,
  saveGpaRecord,
} = require("../services/gpaService");

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
  return id;
}

function recordIncludes() {
  return [
    {
      model: Student,
      as: "student",
      required: true,
      attributes: ["id", "studentId", "firstName", "middleName", "lastName", "gender", "programId"],
      include: [
        {
          model: Program,
          as: "program",
          required: false,
          include: [{ model: Department, as: "department", required: false, attributes: ["id", "name"] }],
        },
      ],
    },
    { model: AcademicTerm, as: "academicTerm", required: true },
    { model: User, as: "recorder", attributes: ["id", "firstName", "lastName"], required: false },
  ];
}

function buildWhere(query) {
  const where = {};
  if (query.studentId) where.studentId = parseId(query.studentId, "Student ID");
  if (query.academicTermId) where.academicTermId = parseId(query.academicTermId, "Academic term ID");
  return where;
}

async function findRecords(query) {
  return GpaRecord.findAll({
    where: buildWhere(query),
    include: recordIncludes(),
    order: [["createdAt", "DESC"]],
  });
}

async function listGpaRecords(req, res) {
  try {
    const records = await findRecords(req.query);
    return res.json({ records, count: records.length });
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to load GPA records." });
  }
}

async function getGpaDetail(req, res) {
  try {
    const studentId = parseId(req.params.studentId, "Student ID");
    const academicTermId = parseId(req.params.academicTermId, "Academic term ID");
    return res.json(await buildGpaDetail(studentId, academicTermId, undefined, { approvedOnly: true }));
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to calculate GPA detail." });
  }
}

async function getStudentGpaHistory(req, res) {
  try {
    const studentId = parseId(req.params.studentId, "Student ID");
    return res.json(await buildStudentGpaHistory(studentId, undefined, { approvedOnly: false }));
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to load the student's GPA history." });
  }
}

async function upsertGpaRecord(req, res) {
  try {
    const studentId = parseId(req.body.studentId, "Student ID");
    const academicTermId = parseId(req.body.academicTermId, "Academic term ID");
    const result = await saveGpaRecord({
      studentId,
      academicTermId,
      recordedBy: req.user.id,
      remarks: req.body.remarks,
    });
    return res.status(201).json({ message: "GPA record saved successfully.", detail: result });
  } catch (error) {
    const status = error.name === "SequelizeUniqueConstraintError" ? 409 : 400;
    return res.status(status).json({ message: error.message || "Failed to save GPA record." });
  }
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function recordStudentName(record) {
  return [record.student?.firstName, record.student?.middleName, record.student?.lastName].filter(Boolean).join(" ");
}

function recordTermName(record) {
  return `${record.academicTerm?.academicYear || ""} Semester ${record.academicTerm?.semester || ""}`.trim();
}

async function exportGpaRecords(req, res) {
  try {
    const format = String(req.query.format || "csv").trim().toLowerCase();
    if (!["csv", "excel", "xls", "pdf"].includes(format)) {
      return res.status(400).json({ message: "Export format must be csv, excel, xls, or pdf." });
    }
    const records = await findRecords(req.query);
    const suffix = req.query.academicTermId ? `term-${req.query.academicTermId}` : "all-terms";

    if (format === "pdf") {
      res.status(200);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="gpa-records-${suffix}.pdf"`);
      const document = new PDFDocument({ margin: 36, size: "A4", layout: "landscape" });
      document.pipe(res);
      document.fontSize(16).font("Helvetica-Bold").text("Mekdela Amba University", { align: "center" });
      document.fontSize(13).text("Semester GPA Records", { align: "center" });
      document.moveDown(0.5);
      document.fontSize(8).font("Helvetica").text(`Generated: ${new Date().toLocaleString()} | Records: ${records.length}`);
      document.moveDown(0.6);
      const headers = ["Student ID", "Student Name", "Gender", "Academic Term", "Credits", "Semester GPA", "Cumulative GPA", "Remarks"];
      const widths = [72, 130, 52, 92, 48, 65, 70, 170];
      let y = document.y;
      const drawRow = (values, header = false) => {
        let x = document.page.margins.left;
        const height = header ? 24 : 22;
        if (header) document.rect(x, y, widths.reduce((sum, width) => sum + width, 0), height).fill("#dbeafe");
        values.forEach((value, index) => {
          document.fillColor(header ? "#1e3a8a" : "#111827").font(header ? "Helvetica-Bold" : "Helvetica").fontSize(header ? 8 : 7.5).text(String(value ?? ""), x + 3, y + 7, { width: widths[index] - 6, height: height - 6, ellipsis: true });
          document.strokeColor("#cbd5e1").rect(x, y, widths[index], height).stroke();
          x += widths[index];
        });
        y += height;
        if (y > document.page.height - 55) { document.addPage(); y = document.page.margins.top; }
      };
      drawRow(headers, true);
      records.forEach((record) => drawRow([
        record.student?.studentId,
        recordStudentName(record),
        record.student?.gender,
        recordTermName(record),
        Number(record.totalCreditHours || 0).toFixed(2),
        Number(record.semesterGpa || 0).toFixed(2),
        Number(record.cumulativeGpa || 0).toFixed(2),
        record.remarks || "",
      ]));
      document.end();
      return;
    }

    const rows = [
      ["Student ID", "Student Name", "Gender", "Academic Term", "Total Credit Hours", "Semester GPA", "Cumulative GPA", "Remarks"],
      ...records.map((record) => [
        record.student?.studentId,
        recordStudentName(record),
        record.student?.gender,
        recordTermName(record),
        Number(record.totalCreditHours || 0).toFixed(2),
        Number(record.semesterGpa || 0).toFixed(2),
        Number(record.cumulativeGpa || 0).toFixed(2),
        record.remarks || "",
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
    res.status(200);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="gpa-records-${suffix}.csv"`);
    return res.send(csv);
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to export GPA records." });
  }
}

module.exports = {
  listGpaRecords,
  getGpaDetail,
  getStudentGpaHistory,
  upsertGpaRecord,
  exportGpaRecords,
};
