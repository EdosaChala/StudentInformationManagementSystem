
/*
|--------------------------------------------------------------------------
| Student Academic Navigation
|--------------------------------------------------------------------------
|
| Central definition for the Student Academic module.
| Keeping the configuration here makes it easier to reuse
| from Dashboard, sidebar and future breadcrumb components.
|
*/

const STUDENT_ACADEMIC_NAVIGATION = {
  path: "/student-academic",

  title: "Student Academic",

  shortTitle: "Academic",

  description:
    "View and manage student academic placement.",

  icon: "🎓",

  roles: [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "STUDENT",
  ],

  managementRoles: [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ],

  studentRoles: [
    "STUDENT",
  ],

  hierarchy: [
    {
      key: "college",
      label: "College",
    },

    {
      key: "department",
      label: "Department",
    },

    {
      key: "program",
      label: "Program",
    },

    {
      key: "curriculum",
      label: "Curriculum",
    },
  ],
};

/*
|--------------------------------------------------------------------------
| Check role access
|--------------------------------------------------------------------------
*/

export function
canAccessStudentAcademic(
  role
) {
  return STUDENT_ACADEMIC_NAVIGATION.roles.includes(
    role
  );
}

/*
|--------------------------------------------------------------------------
| Check management access
|--------------------------------------------------------------------------
*/

export function
canManageStudentAcademic(
  role
) {
  return STUDENT_ACADEMIC_NAVIGATION.managementRoles.includes(
    role
  );
}

/*
|--------------------------------------------------------------------------
| Check student access
|--------------------------------------------------------------------------
*/

export function
isStudentAcademicStudent(
  role
) {
  return STUDENT_ACADEMIC_NAVIGATION.studentRoles.includes(
    role
  );
}

/*
|--------------------------------------------------------------------------
| Default export
|--------------------------------------------------------------------------
*/

export default
  STUDENT_ACADEMIC_NAVIGATION;
