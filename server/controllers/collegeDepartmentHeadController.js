const { Op } = require("sequelize");
const College = require("../models/College");
const Department = require("../models/Department");
const User = require("../models/User");
const { sequelize } = require("../models");

function sendForbidden(res, message) {
  return res.status(403).json({ message });
}

async function getCollegeAccount(req, res, transaction) {
  if (req.user?.role !== "COLLEAGUE_DEAN") {
    sendForbidden(res, "Only a COLLEAGUE DEAN account may manage Department Head assignments.");
    return null;
  }

  const account = await User.findByPk(Number(req.user.id), { transaction });
  if (!account || !account.isActive || account.role !== "COLLEAGUE_DEAN" || !account.collegeId) {
    sendForbidden(res, "Your COLLEAGUE DEAN account is inactive or is not linked to a college.");
    return null;
  }

  const college = await College.findByPk(account.collegeId, { transaction });
  if (!college || college.status !== "ACTIVE") {
    sendForbidden(res, "Your college is not active.");
    return null;
  }

  return { account, college };
}

async function getCollegeDepartmentDirectory(req, res) {
  try {
    const context = await getCollegeAccount(req, res);
    if (!context) return;

    const departments = await Department.findAll({
      // A shared General Department is included only if it belongs to this college.
      where: { collegeId: context.college.id },
      attributes: ["id", "code", "name", "status", "collegeId"],
      order: [["name", "ASC"]],
    });
    const departmentIds = departments.map((department) => department.id);
    const heads = departmentIds.length
      ? await User.findAll({
          where: {
            departmentId: { [Op.in]: departmentIds },
            role: "DEPARTMENT_HEAD",
          },
          attributes: ["id", "firstName", "lastName", "email", "departmentId", "isActive"],
        })
      : [];
    const headsByDepartment = new Map(
      heads.map((head) => [Number(head.departmentId), head])
    );

    return res.json({
      college: { id: context.college.id, name: context.college.name },
      departments: departments.map((department) => ({
        id: department.id,
        code: department.code,
        name: department.name,
        status: department.status,
        collegeId: department.collegeId,
        currentHead: headsByDepartment.get(Number(department.id)) || null,
      })),
    });
  } catch (error) {
    console.error("College department directory error:", error);
    return res.status(500).json({ message: "Failed to load your college department directory." });
  }
}

async function getDepartmentHeadManagement(req, res) {
  try {
    const context = await getCollegeAccount(req, res);
    if (!context) return;

    const departments = await Department.findAll({
      where: { collegeId: context.college.id },
      attributes: ["id", "code", "name", "status", "headName", "collegeId"],
      order: [["name", "ASC"]],
    });
    const ids = departments.map((department) => department.id);

    if (!ids.length) {
      return res.json({
        college: { id: context.college.id, name: context.college.name },
        departments: [],
      });
    }

    const [heads, faculty] = await Promise.all([
      User.findAll({
        where: { departmentId: { [Op.in]: ids }, role: "DEPARTMENT_HEAD" },
        attributes: ["id", "firstName", "lastName", "email", "departmentId", "isActive"],
        order: [["firstName", "ASC"], ["lastName", "ASC"]],
      }),
      User.findAll({
        where: {
          departmentId: { [Op.in]: ids },
          role: "LECTURE",
          isActive: true,
        },
        attributes: ["id", "firstName", "lastName", "email", "role", "departmentId", "staffId"],
        order: [["firstName", "ASC"], ["lastName", "ASC"]],
      }),
    ]);

    const headByDepartment = new Map(heads.map((head) => [Number(head.departmentId), head]));
    const facultyByDepartment = new Map();
    for (const person of faculty) {
      if (!String(person.staffId || "").trim()) continue;
      const key = Number(person.departmentId);
      if (!facultyByDepartment.has(key)) facultyByDepartment.set(key, []);
      facultyByDepartment.get(key).push(person);
    }

    return res.json({
      college: { id: context.college.id, name: context.college.name },
      departments: departments.map((department) => ({
        id: department.id,
        code: department.code,
        name: department.name,
        status: department.status,
        collegeId: department.collegeId,
        headName: department.headName,
        currentHead: headByDepartment.get(Number(department.id)) || null,
        candidates: facultyByDepartment.get(Number(department.id)) || [],
      })),
    });
  } catch (error) {
    console.error("College Department Head list error:", error);
    return res.status(500).json({ message: "Failed to load Department Head assignments." });
  }
}

async function setDepartmentHead(req, res) {
  const transaction = await sequelize.transaction();
  try {
    const context = await getCollegeAccount(req, res, transaction);
    if (!context) {
      await transaction.rollback();
      return;
    }

    const departmentId = Number(req.params.departmentId);
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      await transaction.rollback();
      return res.status(400).json({ message: "A valid department ID is required." });
    }

    const rawUserId = req.body?.userId;
    const userId = rawUserId === null || rawUserId === "" || rawUserId === undefined
      ? null
      : Number(rawUserId);
    if (userId !== null && (!Number.isInteger(userId) || userId <= 0)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Choose a valid faculty member or leave the department unassigned." });
    }

    const department = await Department.findOne({
      where: { id: departmentId, collegeId: context.college.id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!department) {
      await transaction.rollback();
      return sendForbidden(res, "You may assign Department Heads only for departments in your college.");
    }

    const currentHead = await User.findOne({
      where: { departmentId, role: "DEPARTMENT_HEAD" },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (userId === null) {
      if (currentHead) {
        if (!String(currentHead.staffId || "").trim()) {
          await transaction.rollback();
          return res.status(409).json({
            message: "The current Department Head has no Faculty Staff ID, so the account cannot safely return to Faculty. Add the faculty identity before removing the assignment."
          });
        }
        currentHead.role = "LECTURE";
        await currentHead.save({ transaction });
      }
      department.headName = null;
      await department.save({ transaction });
      await transaction.commit();
      return res.json({ message: "Department Head assignment removed.", departmentId, currentHead: null });
    }

    let newHead = await User.findOne({
      where: {
        id: userId,
        departmentId,
        isActive: true,
        [Op.or]: [
          { role: "LECTURE" },
          ...(currentHead ? [{ role: "DEPARTMENT_HEAD" }] : []),
        ],
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (
      !newHead ||
      (newHead.role === "DEPARTMENT_HEAD" && Number(newHead.id) !== Number(currentHead?.id)) ||
      !String(newHead.staffId || "").trim()
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "The selected person must be active faculty in this department with a Faculty Staff ID and cannot head another department.",
      });
    }

    if (currentHead && Number(currentHead.id) !== Number(newHead.id)) {
      if (!String(currentHead.staffId || "").trim()) {
        await transaction.rollback();
        return res.status(409).json({
          message: "The current Department Head has no Faculty Staff ID, so the account cannot safely return to Faculty. Add the faculty identity before reassigning the department."
        });
      }
      currentHead.role = "LECTURE";
      await currentHead.save({ transaction });
    }

    newHead.role = "DEPARTMENT_HEAD";
    await newHead.save({ transaction });
    department.headName = `${newHead.firstName || ""} ${newHead.lastName || ""}`.trim();
    await department.save({ transaction });
    await transaction.commit();

    return res.json({
      message: "Department Head assigned successfully.",
      departmentId,
      currentHead: {
        id: newHead.id,
        firstName: newHead.firstName,
        lastName: newHead.lastName,
        email: newHead.email,
      },
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    console.error("College Department Head assignment error:", error);
    return res.status(500).json({ message: "Failed to save the Department Head assignment." });
  }
}

module.exports = {
  getCollegeDepartmentDirectory,
  getDepartmentHeadManagement,
  setDepartmentHead,
};
