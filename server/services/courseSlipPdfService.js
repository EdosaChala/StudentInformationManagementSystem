const PDFDocument =
  require("pdfkit");

function safeText(
  value
) {
  return value ===
    null ||
    value === undefined
    ? ""
    : String(value);
}

function moneyNumber(
  value
) {
  const number =
    Number(value);

  return Number.isFinite(
    number
  )
    ? number
    : 0;
}

function drawHeader(
  doc,
  slip
) {
  const batch =
    slip.batch;

  const universityName =
    "MEKDELA AMBA UNIVERSITY";

  const collegeName =
    batch.department?.college
      ?.name ||
    "College";

  doc
    .fontSize(17)
    .font("Helvetica-Bold")
    .text(
      universityName,
      {
        align: "center",
      }
    );

  doc
    .moveDown(0.2)
    .fontSize(11)
    .font("Helvetica")
    .text(
      collegeName,
      {
        align: "center",
      }
    );

  doc
    .moveDown(0.2)
    .fontSize(13)
    .font("Helvetica-Bold")
    .text(
      "COURSE SLIP",
      {
        align: "center",
      }
    );

  doc.moveDown(0.7);

  doc
    .moveTo(50, doc.y)
    .lineTo(
      doc.page.width - 50,
      doc.y
    )
    .stroke();

  doc.moveDown(0.6);
}

function drawStudentInformation(
  doc,
  slip
) {
  const student =
    slip.student;

  const batch =
    slip.batch;

  const program =
    student?.program;

  const academicTerm =
    batch?.academicTerm;

  const leftX = 50;
  const rightX = 315;

  const startY =
    doc.y;

  doc
    .fontSize(9)
    .font("Helvetica-Bold")
    .text(
      "Student ID:",
      leftX,
      startY
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        student?.studentId
      ),
      leftX + 75,
      startY
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Name:",
      leftX,
      startY + 16
    );

  doc
    .font("Helvetica")
    .text(
      `${safeText(
        student?.firstName
      )} ${safeText(
        student?.lastName
      )}`,
      leftX + 75,
      startY + 16
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Program:",
      leftX,
      startY + 32
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        program?.name
      ),
      leftX + 75,
      startY + 32
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Department:",
      rightX,
      startY
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        batch?.department?.name
      ),
      rightX + 75,
      startY
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Academic Year:",
      rightX,
      startY + 16
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        academicTerm?.academicYear
      ),
      rightX + 75,
      startY + 16
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Semester:",
      rightX,
      startY + 32
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        academicTerm?.semester
      ),
      rightX + 75,
      startY + 32
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Year of Study:",
      rightX,
      startY + 48
    );

  doc
    .font("Helvetica")
    .text(
      safeText(
        batch?.yearLevel
      ),
      rightX + 75,
      startY + 48
    );

  doc.moveDown(4);
}

function drawTable(
  doc,
  items
) {
  const tableTop =
    doc.y;

  const columns = [
    {
      title: "#",
      x: 50,
      width: 25,
    },

    {
      title: "Course Code",
      x: 75,
      width: 75,
    },

    {
      title: "Course Name",
      x: 150,
      width: 175,
    },

    {
      title: "Credit",
      x: 325,
      width: 45,
    },

    {
      title: "Lecture",
      x: 370,
      width: 45,
    },

    {
      title: "Lab",
      x: 415,
      width: 40,
    },

    {
      title: "Tutorial",
      x: 455,
      width: 50,
    },

    {
      title: "HS",
      x: 505,
      width: 35,
    },
  ];

  const tableWidth =
    490;

  doc
    .font("Helvetica-Bold")
    .fontSize(7);

  doc
    .rect(
      50,
      tableTop,
      tableWidth,
      24
    )
    .fill("#eeeeee")
    .stroke();

  for (
    const column of columns
  ) {
    doc
      .fillColor("black")
      .text(
        column.title,
        column.x + 2,
        tableTop + 7,
        {
          width:
            column.width - 4,

          align:
            "center",
        }
      );
  }

  let y =
    tableTop + 24;

  doc.font(
    "Helvetica"
  );

  let totalCredits = 0;
  let totalLecture = 0;
  let totalLab = 0;
  let totalTutorial = 0;
  let totalHS = 0;

  items.forEach(
    (
      item,
      index
    ) => {
      if (
        y > 720
      ) {
        doc.addPage();

        y = 60;
      }

      const credit =
        moneyNumber(
          item.creditHours
        );

      const lecture =
        moneyNumber(
          item.lectureHours
        );

      const lab =
        moneyNumber(
          item.labHours
        );

      const tutorial =
        moneyNumber(
          item.tutorialHours
        );

      const hs =
        moneyNumber(
          item.hsHours
        );

      totalCredits +=
        credit;

      totalLecture +=
        lecture;

      totalLab +=
        lab;

      totalTutorial +=
        tutorial;

      totalHS +=
        hs;

      doc
        .rect(
          50,
          y,
          tableWidth,
          34
        )
        .stroke();

      doc
        .fontSize(7)
        .text(
          String(
            index + 1
          ),
          52,
          y + 11,
          {
            width: 21,
            align:
              "center",
          }
        );

      doc.text(
        safeText(
          item.courseCode
        ),
        77,
        y + 11,
        {
          width: 71,
        }
      );

      doc.text(
        safeText(
          item.courseName
        ),
        152,
        y + 7,
        {
          width: 171,
          height: 25,
        }
      );

      doc.text(
        credit.toFixed(2),
        327,
        y + 11,
        {
          width: 41,
          align:
            "center",
        }
      );

      doc.text(
        lecture.toFixed(1),
        372,
        y + 11,
        {
          width: 41,
          align:
            "center",
        }
      );

      doc.text(
        lab.toFixed(1),
        417,
        y + 11,
        {
          width: 36,
          align:
            "center",
        }
      );

      doc.text(
        tutorial.toFixed(1),
        457,
        y + 11,
        {
          width: 46,
          align:
            "center",
        }
      );

      doc.text(
        hs.toFixed(1),
        507,
        y + 11,
        {
          width: 31,
          align:
            "center",
        }
      );

      y += 34;
    }
  );

  doc
    .rect(
      50,
      y,
      tableWidth,
      28
    )
    .fill("#eeeeee")
    .stroke();

  doc
    .fillColor("black")
    .font("Helvetica-Bold")
    .fontSize(7)
    .text(
      "TOTAL",
      152,
      y + 10,
      {
        width: 171,
        align:
          "right",
      }
    );

  doc.text(
    totalCredits.toFixed(2),
    327,
    y + 10,
    {
      width: 41,
      align: "center",
    }
  );

  doc.text(
    totalLecture.toFixed(1),
    372,
    y + 10,
    {
      width: 41,
      align: "center",
    }
  );

  doc.text(
    totalLab.toFixed(1),
    417,
    y + 10,
    {
      width: 36,
      align: "center",
    }
  );

  doc.text(
    totalTutorial.toFixed(1),
    457,
    y + 10,
    {
      width: 46,
      align: "center",
    }
  );

  doc.text(
    totalHS.toFixed(1),
    507,
    y + 10,
    {
      width: 31,
      align: "center",
    }
  );

  return {
    totalCredits,
    totalLecture,
    totalLab,
    totalTutorial,
    totalHS,
    bottomY:
      y + 28,
  };
}

function drawFooter(
  doc,
  slip,
  bottomY
) {
  let y =
    bottomY + 40;

  if (
    y > 690
  ) {
    doc.addPage();

    y = 70;
  }

  doc
    .font("Helvetica")
    .fontSize(9);

  doc.text(
    "Remarks:",
    50,
    y
  );

  doc
    .moveTo(50, y + 14)
    .lineTo(
      540,
      y + 14
    )
    .stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .text(
      "Department Head Signature:",
      50,
      y + 55
    );

  doc
    .font("Helvetica")
    .text(
      "______________________________",
      50,
      y + 72
    );

  doc
    .font("Helvetica-Bold")
    .text(
      "Student Signature:",
      320,
      y + 55
    );

  doc
    .font("Helvetica")
    .text(
      "______________________________",
      320,
      y + 72
    );

  doc
    .fontSize(7)
    .font("Helvetica")
    .text(
      `Generated by SIMS • ${new Date().toLocaleString()}`,
      50,
      y + 115,
      {
        align:
          "center",
        width:
          490,
      }
    );
}

function generateCourseSlipPdf(
  slip,
  response
) {
  const doc =
    new PDFDocument({
      size: "A4",
      margin: 50,
      bufferPages: true,
    });

  response.setHeader(
    "Content-Type",
    "application/pdf"
  );

  response.setHeader(
    "Content-Disposition",
    `inline; filename="course-slip-${safeText(
      slip.student?.studentId
    )}.pdf"`
  );

  doc.pipe(response);

  drawHeader(
    doc,
    slip
  );

  drawStudentInformation(
    doc,
    slip
  );

  const result =
    drawTable(
      doc,
      slip.items || []
    );

  drawFooter(
    doc,
    slip,
    result.bottomY
  );

  doc.end();
}

module.exports = {
  generateCourseSlipPdf,
};