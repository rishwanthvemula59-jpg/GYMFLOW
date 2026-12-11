const express = require("express");
const planController = require("../controllers/planController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

router.get("/", authenticateToken, planController.getPlans);
router.get("/:id", authenticateToken, planController.getPlanById);
router.post("/", authenticateToken, authorizeRole("admin"), planController.createPlan);
router.put("/:id", authenticateToken, authorizeRole("admin"), planController.updatePlan);
router.delete("/:id", authenticateToken, authorizeRole("admin"), planController.deactivatePlan);

module.exports = router;
