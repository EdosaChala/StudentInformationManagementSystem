
const sequelize = require("../config/database");

async function verifyAcademicStructure() {
  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Academic Structure Verification"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | 1. Colleges
    |--------------------------------------------------------------------------
    */

    const [colleges] =
      await sequelize.query(`
        SELECT
          id,
          code,
          name,
          status
        FROM colleges
        ORDER BY id;
      `);

    console.log("");
    console.log(
      `Colleges: ${colleges.length}`
    );

    for (const college of colleges) {
      console.log(
        `  [${college.id}] ${college.code} - ${college.name} (${college.status})`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Departments
    |--------------------------------------------------------------------------
    */

    const [departments] =
      await sequelize.query(`
        SELECT
          d.id,
          d.code,
          d.name,
          d.status,
          d."collegeId",
          c.code AS "collegeCode",
          c.name AS "collegeName"
        FROM departments d
        INNER JOIN colleges c
          ON c.id = d."collegeId"
        ORDER BY d.id;
      `);

    console.log("");
    console.log(
      `Departments: ${departments.length}`
    );

    for (const department of departments) {
      console.log(
        `  [${department.id}] ${department.code} - ${department.name}`
      );

      console.log(
        `      College: ${department.collegeCode} - ${department.collegeName}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Programs
    |--------------------------------------------------------------------------
    */

    const [programs] =
      await sequelize.query(`
        SELECT
          p.id,
          p.code,
          p.name,
          p."degreeLevel",
          p."durationYears",
          p.status,
          p."departmentId",
          d.code AS "departmentCode",
          d.name AS "departmentName"
        FROM programs p
        INNER JOIN departments d
          ON d.id = p."departmentId"
        ORDER BY p.id;
      `);

    console.log("");
    console.log(
      `Programs: ${programs.length}`
    );

    for (const program of programs) {
      console.log(
        `  [${program.id}] ${program.code} - ${program.name}`
      );

      console.log(
        `      Degree: ${program.degreeLevel}`
      );

      console.log(
        `      Duration: ${program.durationYears} years`
      );

      console.log(
        `      Department: ${program.departmentCode} - ${program.departmentName}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Curricula
    |--------------------------------------------------------------------------
    */

    const [curricula] =
      await sequelize.query(`
        SELECT
          cu.id,
          cu.name,
          cu.version,
          cu."effectiveYear",
          cu."totalCredits",
          cu."minimumGraduationCredits",
          cu.status,
          cu."programId",
          p.code AS "programCode",
          p.name AS "programName"
        FROM curricula cu
        INNER JOIN programs p
          ON p.id = cu."programId"
        ORDER BY cu.id;
      `);

    console.log("");
    console.log(
      `Curricula: ${curricula.length}`
    );

    for (const curriculum of curricula) {
      console.log(
        `  [${curriculum.id}] ${curriculum.name}`
      );

      console.log(
        `      Version: ${curriculum.version}`
      );

      console.log(
        `      Effective Year: ${curriculum.effectiveYear}`
      );

      console.log(
        `      Total Credits: ${curriculum.totalCredits}`
      );

      console.log(
        `      Minimum Graduation Credits: ${curriculum.minimumGraduationCredits}`
      );

      console.log(
        `      Program: ${curriculum.programCode} - ${curriculum.programName}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Curriculum Courses
    |--------------------------------------------------------------------------
    */

    const [curriculumCourses] =
      await sequelize.query(`
        SELECT
          cc.id,
          cc."curriculumId",
          cc."courseId",
          cc."yearLevel",
          cc.semester,
          cc."courseCategory",
          cc."isRequired",
          cc."sequenceNo",

          cu.name AS "curriculumName",

          c."courseCode",
          c."courseName",
          c.credits

        FROM curriculum_courses cc

        INNER JOIN curricula cu
          ON cu.id = cc."curriculumId"

        INNER JOIN courses c
          ON c.id = cc."courseId"

        ORDER BY
          cc."curriculumId",
          cc."yearLevel",
          cc.semester,
          cc."sequenceNo",
          cc.id;
      `);

    console.log("");
    console.log(
      `Curriculum Courses: ${curriculumCourses.length}`
    );

    for (const item of curriculumCourses) {
      console.log(
        `  [${item.id}] ${item.courseCode} - ${item.courseName}`
      );

      console.log(
        `      Curriculum: ${item.curriculumName}`
      );

      console.log(
        `      Year ${item.yearLevel}, Semester ${item.semester}`
      );

      console.log(
        `      Category: ${item.courseCategory}`
      );

      console.log(
        `      Required: ${item.isRequired ? "Yes" : "No"}`
      );

      console.log(
        `      Credits: ${item.credits}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 6. Complete hierarchy query
    |--------------------------------------------------------------------------
    */

    const [hierarchy] =
      await sequelize.query(`
        SELECT
          c.code AS "collegeCode",
          c.name AS "collegeName",

          d.code AS "departmentCode",
          d.name AS "departmentName",

          p.code AS "programCode",
          p.name AS "programName",

          cu.name AS "curriculumName",
          cu.version AS "curriculumVersion",

          crs."courseCode",
          crs."courseName",
          crs.credits,

          cc."yearLevel",
          cc.semester,
          cc."courseCategory",
          cc."isRequired"

        FROM colleges c

        INNER JOIN departments d
          ON d."collegeId" = c.id

        INNER JOIN programs p
          ON p."departmentId" = d.id

        INNER JOIN curricula cu
          ON cu."programId" = p.id

        INNER JOIN curriculum_courses cc
          ON cc."curriculumId" = cu.id

        INNER JOIN courses crs
          ON crs.id = cc."courseId"

        ORDER BY
          c.id,
          d.id,
          p.id,
          cu.id,
          cc."yearLevel",
          cc.semester,
          cc.id;
      `);

    console.log("");
    console.log(
      "Complete Hierarchy:"
    );

    if (hierarchy.length === 0) {
      console.log(
        "  No hierarchy records found."
      );
    } else {
      for (const row of hierarchy) {
        console.log("");
        console.log(
          `  College: ${row.collegeCode} - ${row.collegeName}`
        );

        console.log(
          `  Department: ${row.departmentCode} - ${row.departmentName}`
        );

        console.log(
          `  Program: ${row.programCode} - ${row.programName}`
        );

        console.log(
          `  Curriculum: ${row.curriculumName} (${row.curriculumVersion})`
        );

        console.log(
          `  Course: ${row.courseCode} - ${row.courseName}`
        );

        console.log(
          `  Placement: Year ${row.yearLevel}, Semester ${row.semester}`
        );
      }
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Database integrity checks
    |--------------------------------------------------------------------------
    */

    const [orphanDepartments] =
      await sequelize.query(`
        SELECT d.id
        FROM departments d
        LEFT JOIN colleges c
          ON c.id = d."collegeId"
        WHERE c.id IS NULL;
      `);

    const [orphanPrograms] =
      await sequelize.query(`
        SELECT p.id
        FROM programs p
        LEFT JOIN departments d
          ON d.id = p."departmentId"
        WHERE d.id IS NULL;
      `);

    const [orphanCurricula] =
      await sequelize.query(`
        SELECT cu.id
        FROM curricula cu
        LEFT JOIN programs p
          ON p.id = cu."programId"
        WHERE p.id IS NULL;
      `);

    const [orphanCurriculumCourses] =
      await sequelize.query(`
        SELECT cc.id
        FROM curriculum_courses cc
        LEFT JOIN curricula cu
          ON cu.id = cc."curriculumId"
        LEFT JOIN courses c
          ON c.id = cc."courseId"
        WHERE
          cu.id IS NULL
          OR c.id IS NULL;
      `);

    console.log("");
    console.log(
      "Integrity Checks:"
    );

    console.log(
      `  Orphan Departments: ${orphanDepartments.length}`
    );

    console.log(
      `  Orphan Programs: ${orphanPrograms.length}`
    );

    console.log(
      `  Orphan Curricula: ${orphanCurricula.length}`
    );

    console.log(
      `  Orphan Curriculum Courses: ${orphanCurriculumCourses.length}`
    );

    /*
    |--------------------------------------------------------------------------
    | 8. Final result
    |--------------------------------------------------------------------------
    */

    const integrityOk =
      orphanDepartments.length === 0 &&
      orphanPrograms.length === 0 &&
      orphanCurricula.length === 0 &&
      orphanCurriculumCourses.length === 0;

    console.log("");

    if (
      colleges.length === 0 ||
      departments.length === 0 ||
      programs.length === 0 ||
      curricula.length === 0
    ) {
      console.log(
        "RESULT: Academic structure is incomplete."
      );
    } else if (!integrityOk) {
      console.log(
        "RESULT: Academic structure exists but integrity problems were found."
      );
    } else {
      console.log(
        "RESULT: Academic structure is valid."
      );
    }

    console.log("");
    console.log(
      "========================================"
    );
  } catch (error) {
    console.error("");
    console.error(
      "Academic structure verification failed."
    );

    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

verifyAcademicStructure();
