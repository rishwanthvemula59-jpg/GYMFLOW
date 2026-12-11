const express = require("express");
const memberController = require("../controllers/memberController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

router.use(authenticateToken, authorizeRole("admin"));

router.post("/", memberController.createMember);
router.get("/", memberController.getMembers);
router.get("/:id", memberController.getMemberById);
router.put("/:id", memberController.updateMember);
router.delete("/:id", memberController.deactivateMember);

module.exports = router;
