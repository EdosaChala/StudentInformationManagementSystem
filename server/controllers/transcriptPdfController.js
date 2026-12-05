const PDFDocument = require("pdfkit");

const {
  Student,
} = require("../models");

const {
  buildStudentTranscript,
} = require("./transcriptController");

/*
|--------------------------------------------------------------------------
| PDF HELPERS
|--------------------------------------------------------------------------
*/

/*
| Draw transcript table header
*/

function drawTableHeader(doc, y) {
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("Course Code", 50, y, {
      width: 70,
    })
    .text("Course Name", 120, y, {
      width: 165,
    })
    .text("Year Level", 285, y, {
      width: 60,
    })
    .text("Credits", 345, y, {
      width: 45,
      align: "center",
    })
    .text("Grade", 390, y, {
      width: 50,
      align: "center",
    })
    .text("Points", 440, y, {
      width: 60,
      align: "center",
    });

  doc
    .moveTo(50, y + 15)
    .lineTo(500, y + 15)
    .stroke();
}

/*
|--------------------------------------------------------------------------
| DRAW PAGE FOOTER
|--------------------------------------------------------------------------
*/

function drawFooter(doc) {
  const pageHeight =
    doc.page.height;

  doc
    .font("Helvetica")
    .fontSize(7)
    .text(
      "Mekdela Amba University - Student Information Management System",
      50,
      pageHeight - 60,
      {
        width: 495,
        align: "center",
      }
    );
}

/*
|--------------------------------------------------------------------------
| DRAW STUDENT INFORMATION
|--------------------------------------------------------------------------
*/

function drawStudentInformation(
  doc,
  student
) {
  const startY = doc.y;
  const program = student.program || {};
  const department = program.department || {};
  const college = department.college || {};
  const programLabel = [program.code, program.name].filter(Boolean).join(" — ") ||
    (student.programId ? `Program ID ${student.programId}` : "-");

  doc
    .font("Helvetica-Bold")
    .fontSize(10);

  doc.text(
    `Student ID: ${
      student.studentId || "-"
    }`,
    50,
    startY,
    {
      width: 230,
    }
  );

  doc.text(
    `Name: ${
      student.firstName || ""
    } ${
      student.middleName ? `${student.middleName} ` : ""
    }${
      student.lastName || ""
    }`,
    295,
    startY,
    {
      width: 250,
    }
  );

  doc
    .font("Helvetica")
    .fontSize(9);

  doc.text(
    `Email: ${
      student.email || "-"
    }`,
    50,
    startY + 20,
    {
      width: 450,
    }
  );

  doc.text(`Gender: ${student.gender || "-"}`, 50, startY + 38, { width: 220 });
  doc.text(`Date of Birth: ${student.dateOfBirth || "-"}`, 295, startY + 38, { width: 220 });
  doc.text(`Program: ${programLabel}`, 50, startY + 56, { width: 495 });
  doc.text(`Degree Level: ${program.degreeLevel || "-"}`, 50, startY + 74, { width: 220 });
  doc.text(`Year Level: ${student.yearLevel ? `Year ${student.yearLevel}` : "-"}`, 295, startY + 74, { width: 220 });
  doc.text(`College: ${college.name || "-"}`, 50, startY + 92, { width: 220 });
  doc.text(`Department: ${department.name || "-"}`, 295, startY + 92, { width: 250 });
  doc.text(`Student Status: ${student.status || "-"}`, 50, startY + 110, { width: 220 });

  if (
    student.programId
  ) {
    doc.text(
      `Program ID: ${
        student.programId
      }`,
      50,
      startY + 128,
      {
        width: 220,
      }
    );
  }

  if (
    student.curriculumId
  ) {
    doc.text(
      `Curriculum ID: ${
        student.curriculumId
      }`,
      295,
      startY + 128,
      {
        width: 220,
      }
    );
  }

  doc.y =
    startY + 150;

  doc
    .moveTo(50, doc.y)
    .lineTo(545, doc.y)
    .stroke();

  doc.moveDown(1);
}

/*
|--------------------------------------------------------------------------
| GENERATE TRANSCRIPT PDF
|--------------------------------------------------------------------------
|
| GET:
| /api/transcripts/student/:studentId/pdf
|
| Optional:
| ?semester=I
| ?year=2026
|--------------------------------------------------------------------------
*/

async function generateTranscriptPdf(
  req,
  res
) {
  try {
    const {
      studentId,
    } = req.params;

    const {
      semester,
      year,
    } = req.query;

    /*
    |--------------------------------------------------------------------------
    | Build transcript data
    |--------------------------------------------------------------------------
    */

    const transcript =
      await buildStudentTranscript(
        studentId,
        {
          semester,
          year,
        }
      );

    const student =
      transcript.student;

    const courses =
      transcript.transcript || [];

    const summary =
      transcript.summary || {};

    /*
    |--------------------------------------------------------------------------
    | Response headers
    |--------------------------------------------------------------------------
    */

    res.setHeader(
      "Content-Type",
      "application/pdf"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Transcript-${student.studentId}.pdf"`
    );

    /*
    |--------------------------------------------------------------------------
    | Create PDF
    |--------------------------------------------------------------------------
    */

    const doc =
      new PDFDocument({
        size: "A4",
        margin: 50,
        info: {
          Title: `Academic Transcript - ${
            student.studentId
          }`,
          Author:
            "Mekdela Amba University",
          Subject:
            "Student Academic Transcript",
        },
      });

    /*
    |--------------------------------------------------------------------------
    | Pipe PDF to response
    |--------------------------------------------------------------------------
    */

    doc.pipe(res);

    /*
    |--------------------------------------------------------------------------
    | HEADER
    |--------------------------------------------------------------------------
    */

    doc
      .font("Helvetica-Bold")
      .fontSize(18)
      .text(
        "MEKDELA AMBA UNIVERSITY",
        {
          align: "center",
        }
      );

    const transcriptCollege = student.program?.department?.college?.name;
    const transcriptDepartment = student.program?.department?.name;
    if (transcriptCollege) {
      doc
        .font("Helvetica")
        .fontSize(10)
        .text(transcriptCollege, { align: "center" });
    }
    if (transcriptDepartment) {
      doc
        .font("Helvetica")
        .fontSize(9)
        .text(transcriptDepartment, { align: "center" });
    }

    doc
      .font("Helvetica")
      .fontSize(10)
      .text(
        "Student Information Management System",
        {
          align: "center",
        }
      );

    doc.moveDown(0.5);

    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .text(
        "UNOFFICIAL TRANSCRIPT",
        {
          align: "center",
        }
      );

    doc.moveDown(1);

    /*
    |--------------------------------------------------------------------------
    | STUDENT INFORMATION
    |--------------------------------------------------------------------------
    */

    drawStudentInformation(
      doc,
      student
    );

    /*
    |--------------------------------------------------------------------------
    | TRACK CURRENT SEMESTER
    |--------------------------------------------------------------------------
    */

    let currentYear = null;
    let currentSemester = null;

    let y = doc.y;

    /*
    |--------------------------------------------------------------------------
    | DRAW COURSES
    |--------------------------------------------------------------------------
    */

    for (
      const item of courses
    ) {
      /*
      |--------------------------------------------------------------------------
      | New semester section
      |--------------------------------------------------------------------------
      */

      if (
        currentYear !==
          item.year ||
        currentSemester !==
          item.semester
      ) {
        currentYear =
          item.year;

        currentSemester =
          item.semester;

        /*
        | Start a fresh page when necessary
        */

        if (y > 680) {
          drawFooter(doc);

          doc.addPage();

          y = 50;
        }

        /*
        | Academic year / semester
        */

        doc
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(
            `Academic Year: ${
              item.year
            }    Semester: ${
              item.semester
            }`,
            50,
            y
          );

        y += 22;

        drawTableHeader(
          doc,
          y
        );

        y += 25;
      }

      /*
      |--------------------------------------------------------------------------
      | Page overflow
      |--------------------------------------------------------------------------
      */

      if (y > 720) {
        drawFooter(doc);

        doc.addPage();

        y = 50;

        doc
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(
            `Academic Year: ${
              item.year
            }    Semester: ${
              item.semester
            }`,
            50,
            y
          );

        y += 22;

        drawTableHeader(
          doc,
          y
        );

        y += 25;
      }

      /*
      |--------------------------------------------------------------------------
      | Course information
      |--------------------------------------------------------------------------
      */

      doc
        .font("Helvetica")
        .fontSize(9);

      const course =
        item.course || {};

      const grade =
        item.grade || null;

      const courseCode =
        course.courseCode ||
        "-";

      const courseName =
        course.courseName ||
        "-";

      /*
      | Use new credits field first
      */

      const credits =
        Number(
          course.credits
        ) > 0
          ? Number(
              course.credits
            )
          : Number(
              course.creditHours || 0
            );

      const letterGrade =
        grade?.letterGrade ||
        "N/A";

      const gradePoints =
        grade &&
        Number.isFinite(
          Number(
            grade.gradePoints
          )
        )
          ? Number(
              grade.gradePoints
            ).toFixed(2)
          : "N/A";

      /*
      |--------------------------------------------------------------------------
      | Row height
      |--------------------------------------------------------------------------
      |
      | Long course names can wrap, so estimate a safe row height.
      |--------------------------------------------------------------------------
      */

      const nameHeight =
        doc.heightOfString(
          courseName,
          {
            width: 165,
            font: "Helvetica",
            fontSize: 9,
          }
        );

      const rowHeight =
        Math.max(
          25,
          nameHeight + 8
        );

      /*
      |--------------------------------------------------------------------------
      | Table row
      |--------------------------------------------------------------------------
      */

      doc.text(
        courseCode,
        50,
        y,
        {
          width: 70,
        }
      );

      doc.text(
        courseName,
        120,
        y,
        {
          width: 165,
        }
      );

      doc.text(
        item.yearLevel ? `Year ${item.yearLevel}` : "-",
        285,
        y,
        {
          width: 60,
          align: "center",
        }
      );

      doc.text(
        credits
          ? credits.toFixed(2)
          : "0.00",
        345,
        y,
        {
          width: 45,
          align: "center",
        }
      );

      doc.text(
        letterGrade,
        390,
        y,
        {
          width: 50,
          align: "center",
        }
      );

      doc.text(
        gradePoints,
        440,
        y,
        {
          width: 60,
          align: "center",
        }
      );

      /*
      |--------------------------------------------------------------------------
      | Bottom line
      |--------------------------------------------------------------------------
      */

      doc
        .moveTo(
          50,
          y + rowHeight - 4
        )
        .lineTo(
          500,
          y + rowHeight - 4
        )
        .strokeColor("#dddddd")
        .stroke();

      y += rowHeight;
    }

    /*
    |--------------------------------------------------------------------------
    | ACADEMIC SUMMARY
    |--------------------------------------------------------------------------
    */

    if (y > 660) {
      drawFooter(doc);

      doc.addPage();

      y = 50;
    }

    y += 15;

    doc
      .moveTo(50, y)
      .lineTo(545, y)
      .stroke();

    y += 20;

    doc
      .font("Helvetica-Bold")
      .fontSize(12)
      .text(
        "Academic Summary",
        50,
        y
      );

    y += 25;

    /*
    | Summary row 1
    */

    doc
      .font("Helvetica")
      .fontSize(9);

    doc.text(
      `Total Courses: ${
        summary.totalCourses || 0
      }`,
      50,
      y,
      {
        width: 150,
      }
    );

    doc.text(
      `Graded Courses: ${
        summary.gradedCourses || 0
      }`,
      210,
      y,
      {
        width: 150,
      }
    );

    doc.text(
      `Graded Credits: ${
        Number(
          summary.totalGradedCredits ||
            0
        ).toFixed(2)
      }`,
      370,
      y,
      {
        width: 150,
      }
    );

    y += 22;

    /*
    | Summary row 2
    */

    doc.text(
      `Attempted Credits: ${
        Number(
          summary.totalAttemptedCredits ||
            0
        ).toFixed(2)
      }`,
      50,
      y,
      {
        width: 160,
      }
    );

    doc.text(
      `Passed Credits: ${
        Number(
          summary.totalPassedCredits ||
            0
        ).toFixed(2)
      }`,
      220,
      y,
      {
        width: 150,
      }
    );

    doc.text(
      `Cumulative GPA: ${
        summary.cumulativeGPA == null
          ? "-"
          : Number(summary.cumulativeGPA).toFixed(2)
      }`,
      390,
      y,
      {
        width: 150,
      }
    );

    y += 35;

    /*
    |--------------------------------------------------------------------------
    | SEMESTER GPA SUMMARY
    |--------------------------------------------------------------------------
    */

    if (
      transcript.semesters &&
      transcript.semesters.length
    ) {
      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(
          "Semester GPA Summary",
          50,
          y
        );

      y += 20;

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(
          "Academic Year",
          50,
          y,
          {
            width: 100,
          }
        )
        .text(
          "Semester",
          150,
          y,
          {
            width: 80,
          }
        )
        .text(
          "Credits",
          230,
          y,
          {
            width: 80,
            align: "center",
          }
        )
        .text(
          "Quality Points",
          310,
          y,
          {
            width: 100,
            align: "center",
          }
        )
        .text(
          "GPA",
          410,
          y,
          {
            width: 80,
            align: "center",
          }
        )
        .text(
          "CGPA",
          490,
          y,
          {
            width: 55,
            align: "center",
          }
        );

      y += 16;

      doc
        .moveTo(50, y)
        .lineTo(545, y)
        .stroke();

      y += 8;

      for (
        const semester of
          transcript.semesters
      ) {
        if (y > 720) {
          drawFooter(doc);

          doc.addPage();

          y = 50;

          doc
            .font("Helvetica-Bold")
            .fontSize(9)
            .text(
              "Academic Year",
              50,
              y,
              {
                width: 100,
              }
            )
            .text(
              "Semester",
              150,
              y,
              {
                width: 80,
              }
            )
            .text(
              "Credits",
              230,
              y,
              {
                width: 80,
                align: "center",
              }
            )
            .text(
              "Quality Points",
              310,
              y,
              {
                width: 100,
                align: "center",
              }
            )
            .text(
              "GPA",
              410,
              y,
              {
                width: 80,
                align: "center",
              }
            )
            .text(
              "CGPA",
              490,
              y,
              {
                width: 55,
                align: "center",
              }
            );

          y += 25;
        }

        doc
          .font("Helvetica")
          .fontSize(9)
          .text(
            String(
              semester.year
            ),
            50,
            y,
            {
              width: 100,
            }
          )
          .text(
            semester.semester ||
              "-",
            150,
            y,
            {
              width: 80,
            }
          )
          .text(
            Number(
              semester.gradedCredits ||
                0
            ).toFixed(2),
            230,
            y,
            {
              width: 80,
              align: "center",
            }
          )
          .text(
            Number(
              semester.qualityPoints ||
                0
            ).toFixed(2),
            310,
            y,
            {
              width: 100,
              align: "center",
            }
          )
          .text(
            Number(
              semester.semesterGPA ||
                0
            ).toFixed(2),
            410,
            y,
            {
              width: 80,
              align: "center",
            }
          )
          .text(
            semester.cumulativeGPA == null
              ? "-"
              : Number(semester.cumulativeGPA).toFixed(2),
            490,
            y,
            {
              width: 55,
              align: "center",
            }
          );

        y += 18;
      }
    }

    /*
    |--------------------------------------------------------------------------
    | ISSUE INFORMATION
    |--------------------------------------------------------------------------
    */

    if (y > 690) {
      drawFooter(doc);

      doc.addPage();

      y = 50;
    }

    y += 25;

    const issueDate =
      new Date()
        .toISOString()
        .slice(0, 10);

    doc
      .font("Helvetica")
      .fontSize(8)
      .text(
        `Date of Issue: ${issueDate}`,
        50,
        y
      );

    y += 16;

    doc
      .font("Helvetica-Oblique")
      .fontSize(8)
      .text(
        "This is an unofficial transcript generated by SIMS.",
        50,
        y
      );

    /*
    |--------------------------------------------------------------------------
    | FOOTER
    |--------------------------------------------------------------------------
    */

    drawFooter(doc);

    /*
    |--------------------------------------------------------------------------
    | FINISH PDF
    |--------------------------------------------------------------------------
    */

    doc.end();
  } catch (error) {
    console.error(
      "Generate transcript PDF error:",
      error
    );

    if (!res.headersSent) {
      const statusCode =
        Number(
          error.statusCode
        ) || 500;

      return res
        .status(statusCode)
        .json({
          message:
            statusCode === 500
              ? "Failed to generate transcript PDF."
              : error.message,
        });
    }

    res.end();
  }
}

/*
|--------------------------------------------------------------------------
| GENERATE MY TRANSCRIPT PDF
|--------------------------------------------------------------------------
|
| GET:
| /api/transcripts/me/pdf
|--------------------------------------------------------------------------
*/

async function generateMyTranscriptPdf(
  req,
  res
) {
  try {
    if (
      !req.user ||
      !req.user.id
    ) {
      return res.status(401).json({
        message:
          "Authenticated user information is missing.",
      });
    }

    const student =
      await Student.findOne({
        where: {
          userId:
            req.user.id,
        },
      });

    if (!student) {
      return res.status(404).json({
        message:
          "Student profile is not linked to this user account.",
      });
    }

    req.params.studentId =
      student.id;

    return generateTranscriptPdf(
      req,
      res
    );
  } catch (error) {
    console.error(
      "Generate my transcript PDF error:",
      error
    );

    if (!res.headersSent) {
      return res.status(500).json({
        message:
          "Failed to generate your transcript PDF.",
      });
    }

    res.end();
  }
}

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports = {
  generateTranscriptPdf,
  generateMyTranscriptPdf,
};
