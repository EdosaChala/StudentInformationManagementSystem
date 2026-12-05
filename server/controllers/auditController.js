
const {
  Op
} = require("sequelize");

const AuditLog =
  require("../models/AuditLog");

const User =
  require("../models/User");

/* =========================================================
   GET AUDIT LOGS
========================================================= */

async function getAuditLogs(
  req,
  res
) {
  try {
    const page =
      Math.max(
        Number(
          req.query.page || 1
        ),
        1
      );

    const limit =
      Math.min(
        Math.max(
          Number(
            req.query.limit || 20
          ),
          1
        ),
        100
      );

    const offset =
      (page - 1) *
      limit;

    const {
      action,
      entityType,
      search
    } = req.query;

    const where = {};

    if (
      action &&
      action !== "ALL"
    ) {
      where.action =
        String(action)
          .trim()
          .toUpperCase();
    }

    if (
      entityType &&
      entityType !== "ALL"
    ) {
      where.entityType =
        String(
          entityType
        )
          .trim()
          .toUpperCase();
    }

    if (
      search &&
      String(search).trim()
    ) {
      const text =
        String(search).trim();

      where[Op.or] = [
        {
          description: {
            [Op.iLike]:
              `%${text}%`
          }
        },

        {
          endpoint: {
            [Op.iLike]:
              `%${text}%`
          }
        },

        {
          entityId: {
            [Op.iLike]:
              `%${text}%`
          }
        },

        {
          role: {
            [Op.iLike]:
              `%${text}%`
          }
        }
      ];
    }

    const {
      rows,
      count
    } =
      await AuditLog.findAndCountAll({
        where,

        include: [
          {
            model: User,
            as: "user",
            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role"
            ],
            required: false
          }
        ],

        order: [
          [
            "createdAt",
            "DESC"
          ]
        ],

        limit,

        offset
      });

    const totalPages =
      Math.max(
        Math.ceil(
          count / limit
        ),
        1
      );

    return res.status(200).json({
      logs: rows,

      pagination: {
        page,

        limit,

        total:
          count,

        totalPages
      }
    });
  } catch (error) {
    console.error(
      "getAuditLogs error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load audit logs."
    });
  }
}

module.exports = {
  getAuditLogs
};
