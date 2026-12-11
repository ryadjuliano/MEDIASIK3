const express = require("express");
const router = express.Router();
const upload = require("../middlewares/upload");
const threatController = require("../controllers/reportController");

// CRUD routes
router.get("/reports", threatController.getThreats);
router.get("/reports/:id", threatController.getThreatById);
router.post(
  "/reports",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ]),
  threatController.createThreat
);
router.put(
  "/reports/:id",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ]),
  threatController.updateThreat
);
router.delete("/reports/:id", threatController.deleteThreat);
router.get("/categories", threatController.getCategories);

module.exports = router;
