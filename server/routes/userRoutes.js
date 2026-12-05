
const express = require("express");

const {
  getMyProfile,
  uploadMyProfilePicture,
  getProfilePicture,
  getUsers,
  getUserById,
  createUser,
  updateUser,
} = require("../controllers/userController");
const uploadProfilePicture = require("../config/profilePictureUpload");

const User = require("../models/User");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| CURRENT USER PROFILE
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticateToken,
  getMyProfile
);

router.post(
  "/me/avatar",
  authenticateToken,
  uploadProfilePicture.single("avatar"),
  uploadMyProfilePicture
);

router.get(
  "/avatar/:id",
  getProfilePicture
);

/*
|--------------------------------------------------------------------------
| ACTIVE LECTURE
|--------------------------------------------------------------------------
|
| ADMIN
|   → Can see faculty from all departments.
|
| REGISTRAR
|   → Can see faculty from all departments.
|
| DEPARTMENT_HEAD
|   → Can see faculty only from their own department.
|
| The backend performs the filtering.
| The frontend must never be trusted for department authorization.
|
|--------------------------------------------------------------------------
*/

router.get(
  "/faculty",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  async (req, res) => {
    try {
      const currentUser = req.user;

      if (!currentUser) {
        return res.status(401).json({
          message: "Authenticated user was not found.",
        });
      }

      const where = {
        role: "LECTURE",
        isActive: true,
      };

      /*
      * Department Heads are restricted to
      * their own department.
      */

      if (
        currentUser.role === "DEPARTMENT_HEAD"
      ) {
        if (!currentUser.departmentId) {
          return res.status(403).json({
            message:
              "Department Head is not assigned to a department.",
          });
        }

        where.departmentId =
          currentUser.departmentId;
      }

      const faculty = await User.findAll({
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
          "departmentId",
          "isActive",
        ],

        where,

        order: [
          ["firstName", "ASC"],
          ["lastName", "ASC"],
        ],
      });

      return res.status(200).json({
        faculty,
        count: faculty.length,
      });
    } catch (error) {
      console.error(
        "Get faculty list error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load faculty list.",
      });
    }
  }
);

/*
|--------------------------------------------------------------------------
| USER LIST / ACCOUNT PROVISIONING
| Admin: list, create, read, and update.
| Registrar: create operational accounts only (role-limited in controller).
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  authenticateToken,
  authorizeRoles("ADMIN"),
  getUsers
);

router.post(
  "/",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  createUser
);

router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("ADMIN"),
  getUserById
);

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("ADMIN"),
  updateUser
);

module.exports = router;

