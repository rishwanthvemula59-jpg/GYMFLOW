const express = require("express");
const reportController = require("../controllers/reportController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

router.use(authenticateToken, authorizeRole("admin"));

router.post("/", reportController.generateReport);
router.get("/", reportController.listReports);
router.get("/:filename/download", reportController.downloadReport);
router.get("/:filename", reportController.viewReport);
router.put("/:filename", reportController.renameReport);
router.delete("/:filename", reportController.deleteReport);

module.exports = router;
